import { error, fail, redirect } from '@sveltejs/kit';
import { buildBlock, isEditable, readBlockFields } from '#lib/server/block-form.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, url }) => {
	if (!isEditable(params.type)) error(404, 'Not a block type that can be added here');
	return {
		type: params.type,
		section: url.searchParams.get('section') ?? '',
		task: url.searchParams.get('task') ?? ''
	};
};

export const actions: Actions = {
	default: async ({ request, params, url }) => {
		if (!isEditable(params.type)) error(404, 'Not a block type that can be added here');
		const type = params.type;
		const form = await request.formData();
		const f = readForm(form);
		const fields = readBlockFields(f, type);
		if (!f.ok())
			return fail(400, { values: f.values(), errors: f.errors, taskIds: fields.taskIds });

		const id = await changeVehicle(params.slug, (file) => {
			const block = buildBlock(file, fields);
			file.blocks.push(block);
			return block.id;
		});
		// Back to the task it was added from, if any.
		const task = url.searchParams.get('task');
		if (task && fields.taskIds.includes(task)) redirect(303, `/v/${params.slug}/tasks/${task}`);
		redirect(303, `/v/${params.slug}/notebook/${id}`);
	}
};
