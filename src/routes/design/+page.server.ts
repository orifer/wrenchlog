import { dev } from '$app/env';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** The component sheet is for development only: the released app answers 404. */
export const load: PageServerLoad = ({ locals }) => {
	if (!dev) error(404, 'Not found');
	return { theme: locals.theme };
};
