import { error, fail, redirect } from '@sveltejs/kit';
import { blockValues, buildBlock, isEditable, readBlockFields } from '#lib/server/block-form.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	const block = file.blocks.find((b) => b.id === params.id);
	if (!block) error(404, 'Block not found');
	if (!isEditable(block.type)) error(404, "This block can't be edited yet");
	return { block, type: block.type, values: blockValues(block) };
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const form = await request.formData();
		const f = readForm(form);
		const result = await changeVehicle(params.slug, (file) => {
			const index = file.blocks.findIndex((b) => b.id === params.id);
			const existing = file.blocks[index];
			if (!existing) return { missing: true as const };
			if (!isEditable(existing.type)) return { missing: true as const };
			const fields = readBlockFields(f, existing.type, existing);
			if (!f.ok()) return { invalid: true as const, taskIds: fields.taskIds };
			file.blocks[index] = buildBlock(file, fields, existing);
			return { saved: true as const };
		});
		if ('missing' in result) error(404, 'Block not found');
		if ('invalid' in result)
			return fail(400, { values: f.values(), errors: f.errors, taskIds: result.taskIds });
		redirect(303, `/v/${params.slug}/notebook/${params.id}`);
	}
};
