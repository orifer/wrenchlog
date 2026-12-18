import { error } from '@sveltejs/kit';
import { readImage } from '#lib/server/images.js';
import { requireVehicle } from '#lib/server/vehicle-page.js';
import type { RequestHandler } from './$types';

/** A notebook image. Ids never change content, so browsers may keep it. Needs a login, like every page. */
export const GET: RequestHandler = async ({ params }) => {
	const file = await requireVehicle(params.slug);
	const image = file.images.find((i) => i.id === params.id);
	const bytes = image && (await readImage(params.slug, image.id));
	if (!image || !bytes) error(404, 'Image not found');
	return new Response(new Uint8Array(bytes), {
		headers: {
			'content-type': image.mediaType,
			'content-length': String(bytes.length),
			'cache-control': 'private, max-age=31536000, immutable',
			'x-content-type-options': 'nosniff',
			'content-security-policy': "default-src 'none'; sandbox"
		}
	});
};
