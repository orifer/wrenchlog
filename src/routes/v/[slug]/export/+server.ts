import { contentDisposition } from '#lib/server/download.js';
import { leftOutParts, withoutParts } from '#lib/server/export-parts.js';
import { exportSources, exportStream } from '#lib/server/transfer-stream.js';
import { requireVehicle, todayHere } from '#lib/server/vehicle-page.js';
import { APP_VERSION } from '#lib/version.js';
import type { RequestHandler } from './$types';

/**
 * Downloads the vehicle as a Wrenchlog file, read from disk piece by piece as
 * it's sent. The export page's boxes leave parts out (see export-parts.ts);
 * a plain link sends everything.
 */
export const GET: RequestHandler = async ({ params, url }) => {
	const out = leftOutParts(url.searchParams);
	const file = withoutParts(await requireVehicle(params.slug), out);
	const { images, documents, attachments } = exportSources(params.slug, file, {
		documents: !out.has('documents')
	});
	const name = `${params.slug}-${todayHere()}.wrenchlog.json`;
	return new Response(exportStream(file, APP_VERSION, images, documents, attachments), {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': contentDisposition('attachment', name),
			'cache-control': 'no-store'
		}
	});
};
