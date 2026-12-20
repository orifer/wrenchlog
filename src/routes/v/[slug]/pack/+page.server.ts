import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { file } = await parent();
	const v = file.vehicle;
	const pictures = new Set<string>();
	for (const b of file.blocks) {
		if (b.type === 'image') pictures.add(b.imageId);
		if (b.type === 'steps') for (const s of b.steps) for (const i of s.imageIds) pictures.add(i);
	}
	return {
		defaultName: [v.make, v.model].filter(Boolean).join(' '),
		counts: {
			tasks: file.tasks.filter((t) => t.active).length,
			blocks: file.blocks.filter((b) => b.type !== 'image').length,
			pictures: pictures.size,
			parts: file.parts.length,
			tools: file.tools.length,
			documents: file.documents.length
		},
		tooLarge: url.searchParams.has('too-large')
	};
};
