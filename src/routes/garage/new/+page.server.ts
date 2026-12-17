import { fail, redirect } from '@sveltejs/kit';
import { listVehicles, createVehicle, emptyVehicleFile, newId } from '#lib/server/vehicles.js';
import { readForm } from '#lib/server/form.js';
import { readVehicleFields } from '#lib/server/vehicle-form.js';
import { todayHere } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const { vehicles } = await listVehicles();
	return { first: vehicles.length === 0 };
};

export const actions: Actions = {
	default: async ({ request }) => {
		const f = readForm(await request.formData());
		const fields = readVehicleFields(f);
		const km = f.whole('km', { label: 'the odometer', max: 10_000_000 });
		if (!f.ok()) return fail(400, { values: f.values(), errors: f.errors });

		const file = emptyVehicleFile({ ...fields, status: 'active', history: [] });
		if (km !== undefined) {
			file.odometer.push({ id: newId(), date: todayHere(), km, source: 'manual' });
		}
		const slug = await createVehicle(file);
		redirect(303, `/v/${slug}`);
	}
};
