import type { RequestEvent } from '@sveltejs/kit';

/**
 * The visitor's address. Behind a Cloudflare tunnel every request comes from
 * cloudflared, so Cloudflare's header is used when present. Requests that reach
 * the container directly (on the local network) use the socket address.
 */
export function clientAddress(event: RequestEvent): string {
	const forwarded = event.request.headers.get('cf-connecting-ip')?.trim();
	if (forwarded && forwarded.length <= 64) return forwarded;
	try {
		return event.getClientAddress();
	} catch {
		return 'unknown';
	}
}

/** Only same-site paths are allowed as a place to return to after logging in. */
export function safeNext(value: string | null | undefined): string {
	if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\'))
		return '/';
	return value;
}
