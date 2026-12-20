import { fail, redirect } from '@sveltejs/kit';
import { deleteImageFiles, forgetUnusedImages, saveImage } from '#lib/server/images.js';
import { packImageShas, readStaged, stagePack, unstage } from '#lib/server/pack-staging.js';
import {
	applyImport,
	defaultChoices,
	PackError,
	planImport,
	readPack,
	type Choices
} from '#lib/server/packs.js';
import { isStarter, STARTERS } from '#lib/server/starters.js';
import { MAX_FORM_IMPORT_BYTES } from '#lib/server/transfer.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params, url }) => {
	const token = url.searchParams.get('pack');
	if (!token) return { token: null, plan: null, choices: null, expired: false };
	const text = await readStaged(params.slug, token);
	if (text === undefined) return { token: null, plan: null, choices: null, expired: true };
	const { file } = await parent();
	const pack = readPack(text); // Checked when it was chosen.
	const plan = planImport(file, pack, await packImageShas(params.slug, file, pack.id));
	const choices = defaultChoices(plan);
	return {
		token,
		plan,
		expired: false,
		choices: {
			take: [...choices.take],
			taskMap: Object.fromEntries(choices.taskMap)
		}
	};
};

const textOf = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value : '');

/** The preview's choices, from its form. Unknown items are ignored when importing. */
function readChoices(form: FormData): Choices {
	const taskMap = new Map<string, string>();
	const useIntervals = new Set<string>();
	for (const [name, value] of form) {
		if (typeof value !== 'string') continue;
		if (name.startsWith('taskmap:')) taskMap.set(name.slice(8), value);
		if (name.startsWith('interval:')) useIntervals.add(name.slice(9));
	}
	return {
		take: new Set(form.getAll('take').filter((v): v is string => typeof v === 'string')),
		taskMap,
		useIntervals
	};
}

export const actions: Actions = {
	choose: async ({ request, params }) => {
		const upload = (await request.formData()).get('file');
		if (!(upload instanceof File) || upload.size === 0)
			return fail(400, { error: 'Choose a pack file' });
		if (upload.size > MAX_FORM_IMPORT_BYTES)
			return fail(400, { error: 'That file is too large for a pack (95 MB at most)' });
		const text = await upload.text();
		try {
			readPack(text);
		} catch (error) {
			if (error instanceof PackError) return fail(400, { error: error.message });
			throw error;
		}
		const token = await stagePack(params.slug, text);
		redirect(303, `/v/${params.slug}/notebook/import?pack=${token}`);
	},

	/** A starter schedule that comes with the app, through the same preview. */
	starter: async ({ request, params }) => {
		const kind = textOf((await request.formData()).get('kind'));
		if (!isStarter(kind)) return fail(400, { error: 'No such starter schedule' });
		const token = await stagePack(params.slug, STARTERS[kind]);
		redirect(303, `/v/${params.slug}/notebook/import?pack=${token}`);
	},

	import: async ({ request, params }) => {
		const form = await request.formData();
		const token = textOf(form.get('token'));
		const text = await readStaged(params.slug, token);
		if (text === undefined)
			return fail(400, { error: 'This preview has expired. Choose the pack again.' });
		const pack = readPack(text);
		const choices = readChoices(form);
		const written: string[] = [];
		let unused: string[] = [];
		let summary;
		try {
			summary = await changeVehicle(params.slug, async (file) => {
				const result = await applyImport(
					file,
					pack,
					await packImageShas(params.slug, file, pack.id),
					choices,
					async (image) => {
						const stored = await saveImage(params.slug, image.bytes);
						written.push(stored.id);
						return stored;
					}
				);
				unused = forgetUnusedImages(file);
				return result;
			});
		} catch (error) {
			await deleteImageFiles(params.slug, written);
			throw error;
		}
		await deleteImageFiles(params.slug, unused);
		await unstage(params.slug, token);
		return { done: summary, packName: pack.name };
	},

	cancel: async ({ request, params }) => {
		const token = textOf((await request.formData()).get('token'));
		await unstage(params.slug, token);
		redirect(303, `/v/${params.slug}/notebook`);
	}
};
