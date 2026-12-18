import { error, fail, redirect } from '@sveltejs/kit';
import {
	blockValues,
	buildBlock,
	isEditable,
	readBlockFields,
	withImage
} from '#lib/server/block-form.js';
import { readForm } from '#lib/server/form.js';
import { deleteImageFiles, forgetUnusedImages } from '#lib/server/images.js';
import { changeVehicle, requireVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	const block = file.blocks.find((b) => b.id === params.id);
	if (!block) error(404, 'Block not found');
	if (!isEditable(block.type)) error(404, "This block can't be edited yet");
	return { block, type: block.type, values: blockValues(block, file.documents) };
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const form = await request.formData();
		const f = readForm(form);
		const vehicle = await requireVehicle(params.slug);
		const existing = vehicle.blocks.find((b) => b.id === params.id);
		if (!existing || !isEditable(existing.type)) error(404, 'Block not found');

		const fields = readBlockFields(f, existing.type, existing, vehicle.documents);
		const image = await withImage(params.slug, form, f, fields);
		if (!f.ok()) {
			if (image) await deleteImageFiles(params.slug, [image.id]);
			return fail(400, { values: f.values(), errors: f.errors, taskIds: fields.taskIds });
		}

		let result;
		try {
			result = await changeVehicle(params.slug, (file) => {
				const index = file.blocks.findIndex((b) => b.id === params.id);
				const current = file.blocks[index];
				if (!current || current.type !== existing.type) return { missing: true as const };
				if (image) file.images.push(image);
				file.blocks[index] = buildBlock(file, fields, current);
				// A replaced picture isn't shown any more.
				return { unused: forgetUnusedImages(file) };
			});
		} catch (e) {
			if (image) await deleteImageFiles(params.slug, [image.id]);
			throw e;
		}
		if ('missing' in result) {
			if (image) await deleteImageFiles(params.slug, [image.id]);
			error(404, 'Block not found');
		}
		await deleteImageFiles(params.slug, result.unused);
		redirect(303, `/v/${params.slug}/notebook/${params.id}`);
	}
};
