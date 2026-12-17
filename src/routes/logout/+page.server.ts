import { redirect } from '@sveltejs/kit';
import { endSession, SESSION_COOKIE } from '#lib/server/auth/sessions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/settings');

export const actions: Actions = {
	default: async ({ cookies }) => {
		await endSession(cookies.get(SESSION_COOKIE));
		cookies.delete(SESSION_COOKIE, { path: '/' });
		redirect(303, '/login');
	}
};
