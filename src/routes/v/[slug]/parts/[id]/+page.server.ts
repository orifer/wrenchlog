import { error, fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { knownTasks, partValues, readPartFields } from '#lib/server/part-form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	const part = file.parts.find((p) => p.id === params.id);
	if (!part) error(404, 'Part not found');
	return { values: partValues(part), taskIds: part.taskIds };
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const fields = readPartFields(f);
		if (!fields)
			return fail(400, { values: f.values(), errors: f.errors, taskIds: f.all('tasks') });
		await changeVehicle(params.slug, (file) => {
			const part = file.parts.find((p) => p.id === params.id);
			if (!part) error(404, 'Part not found');
			Object.assign(part, knownTasks(file, fields));
		});
		redirect(303, `/v/${params.slug}/parts`);
	},

	delete: async ({ params }) => {
		await changeVehicle(params.slug, (file) => {
			file.parts = file.parts.filter((p) => p.id !== params.id);
		});
		redirect(303, `/v/${params.slug}/parts`);
	}
};
