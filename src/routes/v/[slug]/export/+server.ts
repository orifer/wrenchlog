import { contentDisposition } from '#lib/server/download.js';
import { attachmentPath, documentPath, imagePath } from '#lib/server/storage/paths.js';
import { exportStream } from '#lib/server/transfer-stream.js';
import { requireVehicle, todayHere } from '#lib/server/vehicle-page.js';
import { APP_VERSION } from '#lib/version.js';
import type { RequestHandler } from './$types';

/** Downloads the vehicle as a Wrenchlog file, read from disk piece by piece as it's sent. */
export const GET: RequestHandler = async ({ params, url }) => {
	const file = await requireVehicle(params.slug);
	const images = file.images.map((i) => ({ id: i.id, path: imagePath(params.slug, i.id) }));
	// ?documents=0 leaves the PDFs out, for a smaller file.
	const documents =
		url.searchParams.get('documents') === '0'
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
