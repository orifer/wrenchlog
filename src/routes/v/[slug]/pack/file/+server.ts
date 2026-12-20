import { redirect } from '@sveltejs/kit';
import { contentDisposition } from '#lib/server/download.js';
import { readImage } from '#lib/server/images.js';
import { makePack } from '#lib/server/make-pack.js';
import { MAX_FORM_IMPORT_BYTES } from '#lib/server/transfer.js';
import { requireVehicle } from '#lib/server/vehicle-page.js';
import type { RequestHandler } from './$types';

/** Downloads a pack made from the vehicle: see make-pack.ts for what goes in. */
export const GET: RequestHandler = async ({ params, url }) => {
	const file = await requireVehicle(params.slug);
	const v = file.vehicle;
	const name =
		url.searchParams.get('name')?.trim() ||
		[v.make, v.model].filter(Boolean).join(' ') ||
		'My pack';
	const pack = await makePack(file, {
		name,
		description: url.searchParams.get('description') ?? '',
		pictures: url.searchParams.get('pictures') === '1',
		readImage: (id) => readImage(params.slug, id)
	});
	const body = JSON.stringify(pack, null, '\t');
	// A pack Wrenchlog couldn't import is no use to anyone.
	if (Buffer.byteLength(body) > MAX_FORM_IMPORT_BYTES)
		redirect(303, `/v/${params.slug}/pack?too-large`);
	return new Response(body, {
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'content-disposition': contentDisposition(
				'attachment',
				`${pack.pack.id}.wrenchlog-pack.json`
			),
			'cache-control': 'no-store'
		}
	});
};
