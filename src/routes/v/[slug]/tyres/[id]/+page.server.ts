import { error, fail, redirect } from '@sveltejs/kit';
import { readTyreFields, tyreValues } from '#lib/server/component-form.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle, distanceUnit, todayHere } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file, units } = await parent();
	const tyre = file.tyres.find((t) => t.id === params.id);
	if (!tyre) error(404, 'Tyre not found');
	return { values: tyreValues(tyre, units.distance, file.vehicle.type) };
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const f = readForm(await request.formData(), { distance: await distanceUnit() });
		const fields = readTyreFields(f, todayHere());
		if (!fields) return fail(400, { values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			const tyre = file.tyres.find((t) => t.id === params.id);
			if (!tyre) error(404, 'Tyre not found');
			Object.assign(tyre, fields);
		});
		redirect(303, `/v/${params.slug}/tyres`);
	},

	delete: async ({ params }) => {
		await changeVehicle(params.slug, (file) => {
			file.tyres = file.tyres.filter((t) => t.id !== params.id);
		});
		redirect(303, `/v/${params.slug}/tyres`);
	}
};
