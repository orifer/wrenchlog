import { redirect } from '@sveltejs/kit';
import { documentSize } from '#lib/server/documents.js';
import { TUNNEL_UPLOAD_BYTES } from '#lib/server/transfer.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

/**
 * About how large the Wrenchlog file will be: files travel as base64, a third
 * larger. The app imports any size, but Cloudflare's free plan refuses uploads
 * over 100 MB, so the page says how to import a larger one.
 */
export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	let documentBytes = 0;
	for (const d of file.documents) documentBytes += (await documentSize(params.slug, d.id)) ?? 0;
	const imageBytes = file.images.reduce((sum, i) => sum + i.bytes, 0);
	const exportBytes =
		Math.ceil(((documentBytes + imageBytes) * 4) / 3) + JSON.stringify(file).length;
	return { exportLarge: exportBytes > TUNNEL_UPLOAD_BYTES, exportBytes };
};

export const actions: Actions = {
	archive: async ({ params }) => {
		await changeVehicle(params.slug, (file) => {
			file.vehicle.status = 'archived';
		});
		redirect(303, '/garage');
	},
	restore: async ({ params }) => {
		await changeVehicle(params.slug, (file) => {
			file.vehicle.status = 'active';
		});
		return { restored: true };
	}
};
