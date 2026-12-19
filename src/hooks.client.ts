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

function describe(error: unknown): [string, string | undefined] {
	if (error instanceof Error) return [`${error.name}: ${error.message}`, error.stack];
	return [String(error), undefined];
}

if (typeof window !== 'undefined') {
	window.addEventListener('error', (event) => {
		report(...describe(event.error ?? event.message));
	});
	window.addEventListener('unhandledrejection', (event) => {
		report(...describe(event.reason));
	});
}

export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind === 'unknown') report(...describe(error));
};
