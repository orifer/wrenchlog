import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params, url }) => {
	const { file } = await parent();
	const document = file.documents.find((d) => d.id === params.id);
	if (!document) error(404, 'Document not found');
	const asked = Number(url.searchParams.get('page'));
	const page = Number.isInteger(asked) && asked >= 1 ? Math.min(asked, document.pageCount) : 1;
	return { document, page };
};
