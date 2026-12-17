import { fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { requireVehicle } from '#lib/server/vehicle-page.js';
import { deleteVehicle } from '#lib/server/vehicles.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const typed = f.text('confirm', { label: 'the name', max: 200 }) ?? '';
		const file = await requireVehicle(params.slug);
		if (typed.toLowerCase() !== file.vehicle.name.toLowerCase()) {
			return fail(400, { error: 'Type the vehicle name exactly to confirm' });
		}
		await deleteVehicle(params.slug);
		redirect(303, '/garage');
	}
};
