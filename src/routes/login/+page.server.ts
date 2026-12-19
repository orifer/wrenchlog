import { fail, redirect } from '@sveltejs/kit';
import { limitedCheck } from '#lib/server/auth/attempts.js';
import { safeNext } from '#lib/server/auth/client.js';
import { hashPassword, needsRehash, verifyPassword } from '#lib/server/auth/password.js';
import { isHttps } from '#lib/server/request-origin.js';
import { cookieOptions, createSession, SESSION_COOKIE } from '#lib/server/auth/sessions.js';
import { getSettings, updateSettings } from '#lib/server/settings.js';
import { field } from '#lib/forms.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async (event) => {
		const form = await event.request.formData();
		const password = field(form, 'password');
		const settings = await getSettings();
		if (!settings.passwordHash) redirect(303, '/setup');
		const hash = settings.passwordHash;

		const result = await limitedCheck(
			event,
			'password',
			() => verifyPassword(password, hash),
			'Wrong password'
		);
		if (!result.ok) return fail(result.status, { error: result.error });
		if (needsRehash(hash)) {
			const stronger = await hashPassword(password);
			await updateSettings((s) => {
				if (s.passwordHash === hash) s.passwordHash = stronger;
			});
		}
		const { token } = await createSession(event.request.headers.get('user-agent'));
		event.cookies.set(SESSION_COOKIE, token, cookieOptions(isHttps(event.request)));
		redirect(303, safeNext(event.url.searchParams.get('next')));
	}
};
