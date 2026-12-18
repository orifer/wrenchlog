import { error, fail, redirect } from '@sveltejs/kit';
import { inlineReferences } from '#lib/domain/notebook.js';
import type { Block } from '#lib/schemas/notebook.js';
import type { VehicleFile } from '#lib/schemas/vehicle.js';
import { readForm } from '#lib/server/form.js';
import { deleteImageFiles, forgetUnusedImages } from '#lib/server/images.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	const block = file.blocks.find((b) => b.id === params.id);
	if (!block) error(404, 'Block not found');
	return { block };
};

/** Changes one block; a missing block becomes a 404. */
async function changeBlock<R>(
	slug: string,
	id: string,
	change: (block: Block, file: VehicleFile) => R
): Promise<R> {
	const result = await changeVehicle(slug, (file) => {
		const block = file.blocks.find((b) => b.id === id);
		if (!block) return { missing: true as const };
		return { value: change(block, file) };
	});
	if ('missing' in result) error(404, 'Block not found');
	return result.value;
}

export const actions: Actions = {
	pin: async ({ params }) => {
		await changeBlock(params.slug, params.id, (block) => {
			block.pinned = !block.pinned;
		});
		return { done: 'pin' };
	},

	check: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const index = f.whole('index', { label: 'the item', required: true, max: 1000 });
		if (index === undefined) return fail(400, { error: 'Item not found' });
		await changeBlock(params.slug, params.id, (block) => {
			if (block.type === 'checklist' && block.items[index]) {
				block.items[index].done = !block.items[index].done;
			}
		});
		return { done: 'check' };
	},

	uncheck: async ({ params }) => {
		await changeBlock(params.slug, params.id, (block) => {
			if (block.type === 'checklist') for (const item of block.items) item.done = false;
		});
		return { done: 'uncheck' };
	},

	move: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const direction = f.choice('direction', ['up', 'down'] as const, 'up');
		await changeBlock(params.slug, params.id, (block, file) => {
			const siblings = file.blocks
				.filter((b) => b.sectionId === block.sectionId)
				.sort((a, b) => a.order - b.order);
			siblings.forEach((b, i) => (b.order = i));
			const i = siblings.indexOf(block);
			const j = direction === 'up' ? i - 1 : i + 1;
			if (j < 0 || j >= siblings.length) return;
			[siblings[i].order, siblings[j].order] = [siblings[j].order, siblings[i].order];
		});
		return { done: 'move' };
	},

	delete: async ({ params }) => {
		const unused = await changeBlock(params.slug, params.id, (block, file) => {
			// Steps that show this value get it written in, so they still read correctly.
			if (block.type === 'value') inlineReferences(file.blocks, block);
			file.blocks = file.blocks.filter((b) => b.id !== block.id);
			return forgetUnusedImages(file);
		});
		await deleteImageFiles(params.slug, unused);
		redirect(303, `/v/${params.slug}/notebook`);
	}
};
