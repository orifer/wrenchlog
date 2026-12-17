import { json } from '@sveltejs/kit';
import { APP_VERSION } from '#lib/version.js';

/** Used by the container's health check. */
export function GET() {
	return json({ status: 'ok', version: APP_VERSION }, { headers: { 'cache-control': 'no-store' } });
}
