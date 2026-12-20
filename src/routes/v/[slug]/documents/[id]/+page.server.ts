import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params, url }) => {
	const { file } = await parent();
	const document = file.documents.find((d) => d.id === params.id);
	if (!document) error(404, 'Document not found');
	const asked = Number(url.searchParams.get('page'));
	const page = Number.isInteger(asked) && asked >= 1 ? Math.min(asked, document.pageCount) : 1;
	// Opened from a manual page block: show which, with a way to edit it.
	const blockId = url.searchParams.get('block');
	const block = blockId ? file.blocks.find((b) => b.id === blockId) : undefined;
	// Back from adding a block taken from this page.
	const addedId = url.searchParams.get('added');
	const added = addedId ? file.blocks.find((b) => b.id === addedId) : undefined;
	// Opened from garage mode: back to the same step. Only a notebook page of this vehicle.
	const askedBack = url.searchParams.get('return');
	const notebook = `/v/${params.slug}/notebook/`;
	const returnTo =
		askedBack && askedBack.startsWith(notebook) && !/[\\]|\/\/|\.\./.test(askedBack)
			? askedBack
			: undefined;
	return { document, page, block, added, returnTo };
};
