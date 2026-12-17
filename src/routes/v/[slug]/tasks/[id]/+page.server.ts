import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { overview } = await parent();
	const item = overview.items.find((i) => i.task.id === params.id);
	if (!item) error(404, 'Task not found');
	return { item };
};
