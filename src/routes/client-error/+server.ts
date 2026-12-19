import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

const MAX_PER_MINUTE = 20;
let recent: number[] = [];

function clip(value: unknown, length: number): string {
	return typeof value === 'string' ? value.replace(/\s+$/, '').slice(0, length) : '';
}

/**
 * Errors from the browser, so a problem on a phone shows up in the container
 * log too. Needs a login (like every page); at most 20 reports a minute.
 */
export const POST: RequestHandler = async ({ request }) => {
	const now = Date.now();
	recent = recent.filter((t) => now - t < 60_000);
	if (recent.length >= MAX_PER_MINUTE) return json({ logged: false }, { status: 429 });
	recent.push(now);

	let report: Record<string, unknown> = {};
	try {
		const text = await request.text();
		if (text.length <= 16_384) report = JSON.parse(text) as Record<string, unknown>;
	} catch {
		return json({ logged: false }, { status: 400 });
	}
	const message = clip(report.message, 500) || 'Unknown error';
	const page = clip(report.page, 300);
	const stack = clip(report.stack, 2000);
	console.error(
		`Wrenchlog: error in the browser on ${page || 'a page'}: ${message}${stack ? `\n${stack}` : ''}`
	);
	return json({ logged: true });
};
