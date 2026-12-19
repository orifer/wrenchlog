import { fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { knownTasks } from '#lib/server/part-form.js';
import { readToolFields } from '#lib/server/tool-form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { file } = await parent();
	const task = file.tasks.find((t) => t.id === url.searchParams.get('task'));
	return { task: task?.id };
};

export const actions: Actions = {
	default: async ({ request, params, url }) => {
		const f = readForm(await request.formData());
		const fields = readToolFields(f);
		if (!fields)
			return fail(400, { values: f.values(), errors: f.errors, taskIds: f.all('tasks') });
		await changeVehicle(params.slug, (file) => {
			file.tools.push({ id: newId(), ...knownTasks(file, fields) });
		});
		// Added from a task: back to it, if the tool is still for it.
		const task = url.searchParams.get('task');
		if (task && fields.taskIds.includes(task)) redirect(303, `/v/${params.slug}/tasks/${task}`);
		redirect(303, `/v/${params.slug}/tools`);
	}
};
