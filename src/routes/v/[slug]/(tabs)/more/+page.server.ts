import { redirect } from '@sveltejs/kit';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions } from './$types';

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
