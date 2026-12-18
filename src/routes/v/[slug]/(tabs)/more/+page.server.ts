import { redirect } from '@sveltejs/kit';
import { documentSize } from '#lib/server/documents.js';
import { MAX_IMPORT_BYTES } from '#lib/server/transfer.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

/**
 * About how large the Wrenchlog file will be: files travel as base64, a third
 * larger. Imports above MAX_IMPORT_BYTES are refused, so the page warns first.
 */
export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	let documentBytes = 0;
	for (const d of file.documents) documentBytes += (await documentSize(params.slug, d.id)) ?? 0;
	const imageBytes = file.images.reduce((sum, i) => sum + i.bytes, 0);
	const exportBytes =
		Math.ceil(((documentBytes + imageBytes) * 4) / 3) + JSON.stringify(file).length;
	return { exportTooLarge: exportBytes > MAX_IMPORT_BYTES, exportBytes };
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
