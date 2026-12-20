import { contentDisposition } from '#lib/server/download.js';
import { everythingEntries } from '#lib/server/everything.js';
import { todayHere } from '#lib/server/vehicle-page.js';
import { zipStream } from '#lib/server/zip.js';
import { APP_VERSION } from '#lib/version.js';
import type { RequestHandler } from './$types';

/** Every vehicle and the settings in one zip, written as it's sent. Needs a login, like every page. */
export const GET: RequestHandler = () => {
	const today = todayHere();
	return new Response(zipStream(everythingEntries(APP_VERSION, today)), {
		headers: {
			'content-type': 'application/zip',
			'content-disposition': contentDisposition('attachment', `wrenchlog-everything-${today}.zip`),
			'cache-control': 'no-store'
		}
	});
};
