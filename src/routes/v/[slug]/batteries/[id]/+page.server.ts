import { error, fail, redirect } from '@sveltejs/kit';
import { batteryValues, readBatteryFields } from '#lib/server/component-form.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	const battery = file.batteries.find((b) => b.id === params.id);
	if (!battery) error(404, 'Battery not found');
	return { battery, values: batteryValues(battery) };
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const fields = readBatteryFields(f);
		if (!fields) return fail(400, { values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			const battery = file.batteries.find((b) => b.id === params.id);
			if (!battery) error(404, 'Battery not found');
			Object.assign(battery, fields);
		});
		redirect(303, `/v/${params.slug}/tyres`);
	},

	deleteReading: async ({ request, params }) => {
		const id = (await request.formData()).get('reading');
		await changeVehicle(params.slug, (file) => {
			const battery = file.batteries.find((b) => b.id === params.id);
			if (!battery) error(404, 'Battery not found');
			battery.readings = battery.readings.filter((r) => r.id !== id);
		});
		return { success: 'Reading deleted' };
	},

	delete: async ({ params }) => {
		await changeVehicle(params.slug, (file) => {
			file.batteries = file.batteries.filter((b) => b.id !== params.id);
		});
		redirect(303, `/v/${params.slug}/tyres`);
	}
};
