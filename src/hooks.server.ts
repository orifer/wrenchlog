import { error, redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import type { RequestEvent } from '@sveltejs/kit';
import { building } from '$app/env';
import { FORM_BODY_LIMIT, formatBytes, parseBytes } from '#lib/limits.js';
import { parseTheme, THEME_COOKIE, themeColorMeta } from '#lib/theme.js';
import { clientAddress } from '#lib/server/auth/client.js';
import { cookieOptions, SESSION_COOKIE, validateSession } from '#lib/server/auth/sessions.js';
import { createSetupCode, formatSetupCode } from '#lib/server/auth/setup-code.js';
import { getSettings } from '#lib/server/settings.js';
import {
	isFormSubmission,
	isHttps,
	isSameOriginForm,
	bodyOver,
	tooLargeForVisitor
} from '#lib/server/request-origin.js';
import { prepareStorage } from '#lib/server/startup.js';
import { describeRefusal, RefusedSaveError } from '#lib/server/storage/files.js';
import { ZodError } from 'zod';
import { startPushTimer } from '#lib/server/push/push.js';
import { startDailyCopies } from '#lib/server/backups.js';
import { serverTimeZone, todayHere } from '#lib/server/vehicle-page.js';

export const init: ServerInit = async () => {
	if (building) return;
	await prepareStorage();
	startPushTimer();
	startDailyCopies();
	console.log(
		`Wrenchlog: time zone ${serverTimeZone()}, today is ${todayHere()}. Set TZ to change it.`
	);
	const settings = await getSettings();
	if (!settings.passwordHash) {
		const code = formatSetupCode(createSetupCode());
		console.log(
			`\nWrenchlog first start: open the app and enter this setup code to set your password: ${code}\n` +
				'(A new code is printed each time the app starts until a password is set.)\n'
		);
	}
};

/** The server's upload limit (adapter-node's BODY_SIZE_LIMIT, 512 KB by default), for the browser to check against. */
/** The most a form may send: BODY_SIZE_LIMIT, kept to what a form read whole can take. */
const UPLOAD_LIMIT = Math.min(parseBytes(process.env.BODY_SIZE_LIMIT, 512 * 1024), FORM_BODY_LIMIT);

/** Requests streamed to disk instead of read whole, so not held to UPLOAD_LIMIT. */
const STREAMED = new Set(['/garage/import']);

/**
 * Where a visitor without a valid login is sent, with the page to come back to.
 * A form sent after the login ran out is marked `expired`, so the page can say
 * that it wasn't saved (and keep what was typed) instead of just showing the
 * login. The way back is then the page itself, not the form's action.
 */
function loginAddress(event: RequestEvent): string {
	const path = event.url.pathname;
	const query = new URLSearchParams();
	if (event.request.method === 'POST') {
		query.set('expired', '1');
		if (path !== '/') query.set('next', path);
	} else if (path !== '/') query.set('next', path + event.url.search);
	const text = query.toString();
	return text ? `/login?${text}` : '/login';
}

/** Pages anyone may open. Everything else needs a login. */
const PUBLIC = new Set(['/login', '/healthz']);

export const handle: Handle = async ({ event, resolve }) => {
	// The theme is applied on the server so the page never flashes the wrong colours.
	const theme = parseTheme(event.cookies.get(THEME_COOKIE));
	event.locals.theme = theme;
	event.locals.session = null;

	const path = event.url.pathname;
	if (isFormSubmission(event.request) && !isSameOriginForm(event.request, process.env.ORIGIN)) {
		console.warn(
			`Refused a form sent from ${event.request.headers.get('origin') ?? 'an unknown page'} ` +
				`to ${event.request.headers.get('host') ?? 'an unknown host'}${path}.`
		);
		error(403, 'This form was sent from another site, so it was refused.');
	}

	const settings = await getSettings();

	if (!settings.passwordHash) {
		// First start: only the setup page (and the health check) until a password is set.
		if (path !== '/setup' && path !== '/healthz') redirect(303, '/setup');
	} else {
		const token = event.cookies.get(SESSION_COOKIE);
		const valid = await validateSession(token);
		if (valid) {
			event.locals.session = valid.session;
			if (valid.renewed && token) {
				event.cookies.set(SESSION_COOKIE, token, cookieOptions(isHttps(event.request)));
			}
			if (path === '/login' || path === '/setup') redirect(303, '/');
		} else {
			if (token)
				event.cookies.delete(SESSION_COOKIE, { path: '/', secure: isHttps(event.request) });
			if (path === '/setup') redirect(303, '/login');
			if (!PUBLIC.has(path)) redirect(303, loginAddress(event));
		}
	}

	if (!event.locals.session && tooLargeForVisitor(event.request)) {
		console.warn(
			`Wrenchlog: refused a ${event.request.headers.get('content-length') ?? 'streamed'}-byte request ` +
				`to ${path} from ${clientAddress(event)}, who isn't logged in.`
		);
		error(413, 'This request is too large.');
	}

	if (event.locals.session && !STREAMED.has(path) && bodyOver(event.request, UPLOAD_LIMIT)) {
		console.warn(
			`Wrenchlog: refused a ${event.request.headers.get('content-length') ?? 'streamed'}-byte upload ` +
				`to ${path}; the most a form may send is ${formatBytes(UPLOAD_LIMIT)}.`
		);
		error(413, `This is too large to send; the most is ${formatBytes(UPLOAD_LIMIT)}.`);
	}

	const response = await resolve(event, {
		transformPageChunk: ({ html }) =>
			html
				.replace('%wl.theme%', theme)
				.replace('%wl.theme-color%', themeColorMeta(theme))
				.replace('%wl.upload-limit%', String(UPLOAD_LIMIT))
	});
	logFailure(event.request.method, path, response.status);
	addSecurityHeaders(response);
	return response;
};

/** Standard headers on every response; a route that sets its own keeps them. */
const SECURITY_HEADERS: Record<string, string> = {
	'x-content-type-options': 'nosniff',
	'x-frame-options': 'DENY',
	'referrer-policy': 'same-origin',
	'permissions-policy': 'geolocation=(), microphone=(), payment=(), usb=()',
	'cross-origin-opener-policy': 'same-origin'
};

function addSecurityHeaders(response: Response) {
	try {
		for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
			if (!response.headers.has(name)) response.headers.set(name, value);
		}
	} catch {
		// Some responses (like a redirect) have headers that can't be changed.
	}
}

/**
 * Every failed request leaves a line in the container log, except pages
 * that don't exist, forms sent back with a message on a field, and refused
 * login attempts (logged by the login limit).
 */
function logFailure(method: string, path: string, status: number) {
	if (status < 400 || status === 404) return;
	if (status === 400 && method === 'POST') return;
	// Too many attempts are logged by the login limit, refused saves by handleError.
	if (status === 429 || status === 422) return;
	console.warn(`Wrenchlog: ${method} ${path} answered ${status}.`);
}

/**
 * Errors go to the container log; the page stays generic. Unexpected ones
 * with their stack, refusals (like an upload over the size limit) with their
 * reason. "Not found" isn't logged.
 */
export const handleError: HandleServerError = ({ kind, error: err, event }) => {
	const where = `${event.request.method} ${event.url.pathname}`;
	// A value the form let through but the file's format doesn't allow.
	if (kind === 'unknown' && err instanceof RefusedSaveError) {
		console.warn(`Wrenchlog: refused a save on ${where}: ${(err.cause as Error).message}`);
		return { status: 422, message: err.message };
	}
	if (kind === 'unknown' && err instanceof ZodError) {
		const issue = err.issues[0];
		console.warn(
			`Wrenchlog: refused a save on ${where} at ${issue?.path.join('.') || '(root)'}: ${issue?.message}`
		);
		return { status: 422, message: describeRefusal(issue) };
	}
	if (kind === 'unknown') console.error(`Wrenchlog: error on ${where}:`, err);
	else if (kind === 'framework' && err.status !== 404)
		console.warn(`Wrenchlog: refused ${where}: ${err.status} ${err.message}`);
};
