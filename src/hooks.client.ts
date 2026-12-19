import type { HandleClientError } from '@sveltejs/kit/hooks';

/** Sends a browser error to the server, which writes it to the container log. */
function report(message: string, stack?: string) {
	try {
		const body = JSON.stringify({ message, stack, page: location.pathname });
		const blob = new Blob([body], { type: 'application/json' });
		if (!navigator.sendBeacon?.('/client-error', blob)) {
			void fetch('/client-error', { method: 'POST', body: blob, keepalive: true });
		}
	} catch {
		// Reporting must never cause an error of its own.
	}
}

/**
 * A request that never got an answer: the connection dropped, or the page was
 * left while it loaded. Browsers word it differently; none of it is a fault in
 * the app, and on a phone it happens often, so it isn't reported.
 */
function lostConnection(error: unknown): boolean {
	return (
		error instanceof TypeError &&
		/^(Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.?)$/.test(
			error.message
		)
	);
}

/** Sends a browser error to the server, unless it's only a lost connection. */
function reportError(error: unknown) {
	if (!lostConnection(error)) report(...describe(error));
}

function describe(error: unknown): [string, string | undefined] {
	if (error instanceof Error) return [`${error.name}: ${error.message}`, error.stack];
	return [String(error), undefined];
}

if (typeof window !== 'undefined') {
	window.addEventListener('error', (event) => {
		reportError(event.error ?? event.message);
	});
	window.addEventListener('unhandledrejection', (event) => {
		reportError(event.reason);
	});
}

export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind === 'unknown') reportError(error);
};
