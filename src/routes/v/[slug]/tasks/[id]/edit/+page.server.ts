import { error, fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import {
	applyGroup,
	applyTask,
	readTaskFields,
	removeTask,
	taskValues
} from '#lib/server/task-form.js';
import { changeVehicle, distanceUnit, todayHere } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file, units } = await parent();
	const task = file.tasks.find((t) => t.id === params.id);
	if (!task) error(404, 'Task not found');
	return {
		task,
		values: taskValues(task, units.distance),
		records: file.services.filter((s) => s.taskIds.includes(task.id)).length
	};
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const f = readForm(await request.formData(), { distance: await distanceUnit() });
		const fields = readTaskFields(f, todayHere(), true);
		if (!f.ok()) return fail(400, { values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			const task = file.tasks.find((t) => t.id === params.id);
			if (!task) error(404, 'Task not found');
			applyTask(task, fields, applyGroup(file, fields));
		});
		redirect(303, `/v/${params.slug}/tasks/${params.id}`);
	},

	delete: async ({ params }) => {
		await changeVehicle(params.slug, (file) => removeTask(file, params.id));
		redirect(303, `/v/${params.slug}/tasks`);
	}
};
