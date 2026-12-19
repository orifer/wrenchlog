import { error, redirect } from '@sveltejs/kit';
import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { parseTheme, THEME_COOKIE, themeColorMeta } from '#lib/theme.js';
import { cookieOptions, SESSION_COOKIE, validateSession } from '#lib/server/auth/sessions.js';
import { createSetupCode, formatSetupCode } from '#lib/server/auth/setup-code.js';
import { getSettings } from '#lib/server/settings.js';
import { isFormSubmission, isHttps, isSameOriginForm } from '#lib/server/request-origin.js';
import { prepareStorage } from '#lib/server/startup.js';
import { startPushTimer } from '#lib/server/push/push.js';

export const init: ServerInit = async () => {
	if (building) return;
	await prepareStorage();
	startPushTimer();
	const settings = await getSettings();
	if (!settings.passwordHash) {
		const code = formatSetupCode(createSetupCode());
		console.log(
			`\nWrenchlog first start: open the app and enter this setup code to set your password: ${code}\n` +
				'(A new code is printed each time the app starts until a password is set.)\n'
		);
	}
};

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
			if (!PUBLIC.has(path)) {
				const next = path === '/' ? '' : `?next=${encodeURIComponent(path + event.url.search)}`;
				redirect(303, `/login${next}`);
			}
		}
	}

	return resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('%wl.theme%', theme).replace('%wl.theme-color%', themeColorMeta(theme))
	});
};

/** Errors thrown by the app's own code go to the container log; the page stays generic. */
export const handleError: HandleServerError = ({ kind, error: err, event }) => {
	if (kind === 'unknown')
		console.error(`Error on ${event.request.method} ${event.url.pathname}:`, err);
};
