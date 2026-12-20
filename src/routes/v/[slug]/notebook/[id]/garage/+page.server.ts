import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Garage mode: a steps block one step at a time. The step is in the address. */
export const load: PageServerLoad = async ({ parent, params, url }) => {
	const { file } = await parent();
	const block = file.blocks.find((b) => b.id === params.id);
	if (!block || block.type !== 'steps') error(404, 'Steps not found');
	const asked = Number(url.searchParams.get('step'));
	const step = Number.isInteger(asked) && asked >= 1 ? Math.min(asked, block.steps.length) : 1;
	return {
		block,
		step,
		tools: file.tools.filter((t) => block.toolIds.includes(t.id)),
		parts: file.parts.filter((p) => block.partIds.includes(p.id))
	};
};
