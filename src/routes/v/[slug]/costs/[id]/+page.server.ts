import { error, fail, redirect } from '@sveltejs/kit';
import { categoryChoices } from '#lib/domain/costs.js';
import { costValues, readCostFields } from '#lib/server/cost-form.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	const cost = file.costs.find((c) => c.id === params.id);
	if (!cost) error(404, 'Cost not found');
	return { categories: categoryChoices(file), values: costValues(cost) };
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const fields = readCostFields(f);
		if (!fields) return fail(400, { values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			const cost = file.costs.find((c) => c.id === params.id);
			if (!cost) error(404, 'Cost not found');
			Object.assign(cost, fields);
		});
		redirect(303, `/v/${params.slug}/costs?year=${fields.date.slice(0, 4)}`);
	},

	delete: async ({ params }) => {
		await changeVehicle(params.slug, (file) => {
			file.costs = file.costs.filter((c) => c.id !== params.id);
		});
		redirect(303, `/v/${params.slug}/costs`);
	}
};
