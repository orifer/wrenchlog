import { fail, redirect } from '@sveltejs/kit';
import { categoryChoices } from '#lib/domain/costs.js';
import { readCostFields } from '#lib/server/cost-form.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { file } = await parent();
	return { categories: categoryChoices(file) };
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const fields = readCostFields(f);
		if (!fields) return fail(400, { values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			file.costs.push({ id: newId(), ...fields });
		});
		redirect(303, `/v/${params.slug}/costs?year=${fields.date.slice(0, 4)}`);
	}
};
