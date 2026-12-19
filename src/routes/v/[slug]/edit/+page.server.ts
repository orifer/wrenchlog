import { fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { readVehicleFields, vehicleValues } from '#lib/server/vehicle-form.js';
import { changeVehicle, distanceUnit } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { file, units } = await parent();
	return { values: vehicleValues(file.vehicle, units.distance) };
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const f = readForm(await request.formData(), { distance: await distanceUnit() });
		const fields = readVehicleFields(f);
		if (!f.ok()) return fail(400, { values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			Object.assign(file.vehicle, fields);
		});
		redirect(303, `/v/${params.slug}/more`);
	}
};
