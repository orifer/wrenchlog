import type { RequestEvent } from '@sveltejs/kit';

/**
 * The header that carries the visitor's real address, when the app is told
 * to trust one: CLIENT_ADDRESS_HEADER=cf-connecting-ip behind a Cloudflare
 * tunnel. Anyone who can reach the container directly could send that header
 * with any address, so it's only used when set.
 */
function trustedHeader(): string {
	return (process.env.CLIENT_ADDRESS_HEADER ?? '').trim().toLowerCase();
}

let warnedAboutCloudflare = false;

/**
 * The visitor's address: from the trusted header when one is set and present,
 * otherwise the address the connection comes from (behind a tunnel, that's
 * the tunnel's, shared by every visitor).
 */
export function clientAddress(event: RequestEvent): string {
	const header = trustedHeader();
	if (header) {
		const value = event.request.headers.get(header)?.split(',')[0]?.trim();
		if (value && value.length <= 64) return value;
	} else if (!warnedAboutCloudflare && event.request.headers.has('cf-connecting-ip')) {
		warnedAboutCloudflare = true;
		console.warn(
			'Wrenchlog: requests arrive through Cloudflare, so every visitor shares one address for ' +
				'the login limit. Set CLIENT_ADDRESS_HEADER=cf-connecting-ip to count each visitor on their own.'
		);
	}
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
