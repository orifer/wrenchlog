import { fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { applyGroup, applyTask, readTaskFields } from '#lib/server/task-form.js';
import { changeVehicle, distanceUnit, todayHere } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	group: url.searchParams.get('group') ?? ''
});

export const actions: Actions = {
	default: async ({ request, params }) => {
		const form = await request.formData();
		const f = readForm(form, { distance: await distanceUnit() });
		const fields = readTaskFields(f, todayHere(), false);
		if (!f.ok()) return fail(400, { values: f.values(), errors: f.errors });

		const groupId = await changeVehicle(params.slug, (file) => {
			const task = {
				id: newId(),
				groupId: null,
				name: '',
				baseline: {},
				notes: '',
				active: true,
				order: Math.max(-1, ...file.tasks.map((t) => t.order)) + 1
			};
			const groupId = applyGroup(file, fields);
			applyTask(task, fields, groupId);
			file.tasks.push(task);
			return groupId;
		});
		// Keep adding: most people enter several tasks in a row.
		if (form.get('next') === 'another') {
			return { added: fields.name, group: groupId ?? '' };
		}
		redirect(303, `/v/${params.slug}/tasks`);
	}
};
