import { error, fail, redirect } from '@sveltejs/kit';
import { buildBlock, isEditable, readBlockFields, withImage } from '#lib/server/block-form.js';
import { readForm } from '#lib/server/form.js';
import { deleteImageFiles } from '#lib/server/images.js';
import { changeVehicle, requireVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, url }) => {
	if (!isEditable(params.type)) error(404, 'Not a block type that can be added here');
	return {
		type: params.type,
		section: url.searchParams.get('section') ?? '',
		task: url.searchParams.get('task') ?? '',
		// From the viewer: the document and page to bookmark, or that the block comes from.
		document: url.searchParams.get('document') ?? '',
		page: url.searchParams.get('page') ?? ''
	};
};

export const actions: Actions = {
	default: async ({ request, params, url }) => {
		if (!isEditable(params.type)) error(404, 'Not a block type that can be added here');
		const type = params.type;
		const form = await request.formData();
		const f = readForm(form);
		const { documents } = await requireVehicle(params.slug);
		const fields = readBlockFields(f, type, undefined, documents);
		const image = await withImage(params.slug, form, f, fields);
		if (!f.ok()) {
			if (image) await deleteImageFiles(params.slug, [image.id]);
			return fail(400, { values: f.values(), errors: f.errors, taskIds: fields.taskIds });
		}

		let id: string;
		try {
			id = await changeVehicle(params.slug, (file) => {
				if (image) file.images.push(image);
				const block = buildBlock(file, fields);
				file.blocks.push(block);
				return block.id;
			});
		} catch (e) {
			if (image) await deleteImageFiles(params.slug, [image.id]);
			throw e;
		}
		// Back to the manual page it was added from, to add more from it.
		const from = documents.find((d) => d.id === url.searchParams.get('document'));
		const page = Number(url.searchParams.get('page'));
		if (from && Number.isInteger(page) && page >= 1 && page <= from.pageCount)
			redirect(303, `/v/${params.slug}/documents/${from.id}?page=${page}&added=${id}`);
		// Back to the task it was added from, if any.
		const task = url.searchParams.get('task');
		if (task && fields.taskIds.includes(task)) redirect(303, `/v/${params.slug}/tasks/${task}`);
		redirect(303, `/v/${params.slug}/notebook/${id}`);
	}
};
