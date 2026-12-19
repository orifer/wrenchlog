/**
 * Where a request really came from. The app is opened at two addresses: the public
 * one through the Cloudflare tunnel (ORIGIN) and the server's own address on the local
 * network. SvelteKit's built-in form check only knows ORIGIN, so it is turned off in
 * vite.config.ts and done here instead.
 */

const FORM_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** True for a request a browser would send from another site without asking (a form post). */
export function isFormSubmission(request: Request): boolean {
	if (!UNSAFE_METHODS.has(request.method)) return false;
	const type = (request.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase();
	return FORM_TYPES.includes(type);
}

/**
 * A form post is allowed when the page that sent it is on the same host the request
 * was sent to (any scheme: the local address is plain http), or on the configured
 * public origin (for proxies that rewrite the host).
 */
export function isSameOriginForm(request: Request, configuredOrigin: string | undefined): boolean {
	const origin = request.headers.get('origin');
	if (!origin) return false;
	let sender: URL;
	try {
		sender = new URL(origin);
	} catch {
		return false;
	}
	if (sender.protocol !== 'http:' && sender.protocol !== 'https:') return false;
	const host = request.headers.get('host')?.trim().toLowerCase();
	if (host && sender.host.toLowerCase() === host) return true;
	if (configuredOrigin) {
		try {
			return new URL(configuredOrigin).origin === sender.origin;
		} catch {
			return false;
		}
	}
	return false;
}

/**
 * Whether the browser reached the app over https. The tunnel says so in
 * X-Forwarded-Proto; a form post's Origin says so too. Otherwise (the local address)
 * it's plain http (the Node server itself never speaks https), and cookies must not
 * be marked secure there or the browser drops them.
 */
export function isHttps(request: Request): boolean {
	const forwarded = request.headers.get('x-forwarded-proto')?.split(',', 1)[0].trim().toLowerCase();
	if (forwarded) return forwarded === 'https';
	const origin = request.headers.get('origin');
	return origin?.startsWith('https://') ?? false;
}

/** The most a visitor who isn't logged in may send: a login or setup form is far smaller. */
const VISITOR_BODY_LIMIT = 16 * 1024;

/**
 * True for a request with a body over `limit` bytes, or of unknown size,
 * judged from its headers before any of it is read.
 */
export function bodyOver(request: Request, limit: number): boolean {
	if (request.method === 'GET' || request.method === 'HEAD') return false;
	const length = request.headers.get('content-length');
	if (length === null) return request.headers.has('transfer-encoding');
	const bytes = Number(length);
	return !Number.isFinite(bytes) || bytes > limit;
}

/** True for a request with a body over the visitors' limit, or of unknown size. */
export function tooLargeForVisitor(request: Request): boolean {
	return bodyOver(request, VISITOR_BODY_LIMIT);
}
