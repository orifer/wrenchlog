import { fail, redirect } from '@sveltejs/kit';
import { pageLabelSchema } from '#lib/schemas/notebook.js';
import {
	DocumentError,
	deleteDocumentFile,
	documentSize,
	fingerprint,
	saveDocument
} from '#lib/server/documents.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle, requireVehicle } from '#lib/server/vehicle-page.js';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	const sizes = await Promise.all(file.documents.map((d) => documentSize(params.slug, d.id)));
	return { sizes: Object.fromEntries(file.documents.map((d, i) => [d.id, sizes[i] ?? 0])) };
};

export const actions: Actions = {
	upload: async ({ request, params }) => {
		const form = await request.formData();
		const f = readForm(form);
		const upload = form.get('file');
		const pageCount = f.whole('pageCount', {
			label: 'the number of pages',
			required: true,
			min: 1,
			max: 100_000
		});
		if (!(upload instanceof File) || upload.size === 0) f.fail('file', 'Choose a PDF file');
		else if (pageCount === undefined)
			f.fail('file', "The PDF couldn't be read. Try opening it on your computer first.");
		const name = upload instanceof File ? upload.name.slice(0, 255) : '';
		const title =
			f.text('title', { label: 'a title', max: 160 }) ||
			name
				.replace(/\.pdf$/i, '')
				.trim()
				.slice(0, 160) ||
			'Manual';
		// Page labels some PDFs carry, read in the browser; optional and checked here.
		let pageLabels: z.infer<typeof pageLabelSchema>[] = [];
		try {
			const parsed = z
				.array(pageLabelSchema)
				.max(500)
				.safeParse(
					JSON.parse(f.text('pageLabels', { label: 'page labels', max: 100_000 }) ?? '[]')
				);
			if (parsed.success && pageCount)
				pageLabels = parsed.data.filter((r) => r.fromPage <= r.toPage && r.toPage <= pageCount);
		} catch {
			// Not usable: none.
		}
		if (!f.ok() || !(upload instanceof File) || !pageCount)
			return fail(400, { section: 'upload', errors: f.errors, values: f.values() });

		const bytes = new Uint8Array(await upload.arrayBuffer());
		const same = (await requireVehicle(params.slug)).documents.find(
			(d) => d.fingerprint === fingerprint(bytes)
		);
		if (same)
			return fail(400, {
				section: 'upload',
				errors: { file: `This PDF is already here, as “${same.title}”` },
				values: f.values()
			});

		let document;
		try {
			document = await saveDocument(params.slug, bytes, {
				title,
				fileName: name,
				pageCount,
				pageLabels
			});
		} catch (error) {
			if (error instanceof DocumentError)
				return fail(400, {
					section: 'upload',
					errors: { file: error.message },
					values: f.values()
				});
			throw error;
		}
		try {
			await changeVehicle(params.slug, (file) => {
				file.documents.push(document);
			});
		} catch (error) {
			await deleteDocumentFile(params.slug, document.id);
			throw error;
		}
		redirect(303, `/v/${params.slug}/documents/${document.id}/edit?new=1`);
	}
};
