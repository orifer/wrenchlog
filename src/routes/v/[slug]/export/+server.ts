import { readFile } from 'node:fs/promises';
import { documentPath } from '#lib/server/storage/paths.js';
import { readImage } from '#lib/server/images.js';
import { exportVehicle } from '#lib/server/transfer.js';
import { requireVehicle, todayHere } from '#lib/server/vehicle-page.js';
import { APP_VERSION } from '#lib/version.js';
import type { RequestHandler } from './$types';

/** Downloads the vehicle as a Wrenchlog file. */
export const GET: RequestHandler = async ({ params, url }) => {
	const file = await requireVehicle(params.slug);
	const images = [];
	for (const image of file.images) {
		const bytes = await readImage(params.slug, image.id);
		if (bytes) images.push({ id: image.id, bytes });
	}
	// ?documents=0 leaves the PDFs out, for a smaller file.
	const documents = [];
	if (url.searchParams.get('documents') !== '0') {
		for (const document of file.documents) {
			const bytes = await readFile(documentPath(params.slug, document.id)).catch(() => undefined);
			if (bytes) documents.push({ id: document.id, bytes });
		}
	}
	const body = JSON.stringify(exportVehicle(file, APP_VERSION, images, documents), null, '\t');
	const name = `${params.slug}-${todayHere()}.wrenchlog.json`;
	return new Response(body, {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': `attachment; filename="${name}"`,
			'cache-control': 'no-store'
		}
	});
};
