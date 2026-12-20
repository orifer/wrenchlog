import { contentDisposition } from '#lib/server/download.js';
import { leftOutParts, withoutParts } from '#lib/server/export-parts.js';
import { attachmentPath, documentPath, imagePath } from '#lib/server/storage/paths.js';
import { exportStream } from '#lib/server/transfer-stream.js';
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
	const images = file.images.map((i) => ({ id: i.id, path: imagePath(params.slug, i.id) }));
	const documents = out.has('documents')
		? []
		: file.documents.map((d) => ({ id: d.id, path: documentPath(params.slug, d.id) }));
	const attachments = file.services.flatMap((s) =>
		s.attachments.map((a) => ({ id: a.id, path: attachmentPath(params.slug, a.id) }))
	);
	const name = `${params.slug}-${todayHere()}.wrenchlog.json`;
	return new Response(exportStream(file, APP_VERSION, images, documents, attachments), {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': contentDisposition('attachment', name),
			'cache-control': 'no-store'
		}
	});
};
