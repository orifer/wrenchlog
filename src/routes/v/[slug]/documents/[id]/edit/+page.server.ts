import { error, fail, redirect } from '@sveltejs/kit';
import { formatLabelRanges, parseLabelRanges } from '#lib/domain/page-labels.js';
import { deleteDocumentFile, forgetDocument } from '#lib/server/documents.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params, url }) => {
	const { file } = await parent();
	const document = file.documents.find((d) => d.id === params.id);
	if (!document) error(404, 'Document not found');
	const used = file.blocks.filter(
		(b) =>
			(b.type === 'manualPage' && b.documentId === document.id) ||
			b.source?.documentId === document.id
	).length;
	return {
		document,
		labels: formatLabelRanges(document.pageLabels),
		used,
		fresh: url.searchParams.has('new')
	};
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const title = f.text('title', { label: 'a title', required: true, max: 160 });
		const raw = f.text('labels', { label: 'the page numbers', max: 50_000 }) ?? '';
		const result = await changeVehicle(params.slug, (file) => {
			const document = file.documents.find((d) => d.id === params.id);
			if (!document) return { missing: true as const };
			const parsed = parseLabelRanges(raw, document.pageCount);
			if (parsed.error) f.fail('labels', parsed.error);
			if (!f.ok() || !title) return { invalid: true as const };
			document.title = title;
			document.pageLabels = parsed.labels;
			return { saved: true as const };
		});
		if ('missing' in result) error(404, 'Document not found');
		if ('invalid' in result) return fail(400, { errors: f.errors, values: f.values() });
		return { saved: true };
	},

	delete: async ({ params }) => {
		await changeVehicle(params.slug, (file) => forgetDocument(file, params.id));
		await deleteDocumentFile(params.slug, params.id);
		redirect(303, `/v/${params.slug}/documents`);
	}
};
