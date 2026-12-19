import { fail, redirect } from '@sveltejs/kit';
import { readBatteryFields } from '#lib/server/component-form.js';
import { takeOverBattery } from '#lib/domain/components.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const fields = readBatteryFields(f);
		if (!fields) return fail(400, { values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			takeOverBattery(file.batteries, fields);
			file.batteries.push({ id: newId(), ...fields, readings: [] });
		});
		redirect(303, `/v/${params.slug}/tyres`);
	}
};
