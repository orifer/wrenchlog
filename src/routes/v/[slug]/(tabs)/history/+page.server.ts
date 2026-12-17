import { fail } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions } from './$types';

export const actions: Actions = {
	deleteReading: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const id = f.text('id', { label: 'the reading', required: true, max: 64 });
		if (!id) return fail(400, { error: 'Reading not found' });
		await changeVehicle(params.slug, (file) => {
			file.odometer = file.odometer.filter((r) => r.id !== id);
		});
		return { deleted: id };
	}
};
