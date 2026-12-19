import { error, fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { knownTasks } from '#lib/server/part-form.js';
import { readToolFields, toolValues } from '#lib/server/tool-form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	const tool = file.tools.find((t) => t.id === params.id);
	if (!tool) error(404, 'Tool not found');
	return { values: toolValues(tool), taskIds: tool.taskIds };
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const fields = readToolFields(f);
		if (!fields)
			return fail(400, { values: f.values(), errors: f.errors, taskIds: f.all('tasks') });
		await changeVehicle(params.slug, (file) => {
			const tool = file.tools.find((t) => t.id === params.id);
			if (!tool) error(404, 'Tool not found');
			Object.assign(tool, knownTasks(file, fields));
		});
		redirect(303, `/v/${params.slug}/tools`);
	},

	delete: async ({ params }) => {
		await changeVehicle(params.slug, (file) => {
			file.tools = file.tools.filter((t) => t.id !== params.id);
		});
		redirect(303, `/v/${params.slug}/tools`);
	}
};
