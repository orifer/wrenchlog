import { fail, redirect } from '@sveltejs/kit';
import { limitedCheck } from '#lib/server/auth/attempts.js';
import { hashPassword, passwordProblem, verifyPassword } from '#lib/server/auth/password.js';
import { endAllSessions } from '#lib/server/auth/sessions.js';
import { getSettings, updateSettings } from '#lib/server/settings.js';
import { field } from '#lib/forms.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async (event) => {
		const { request, locals } = event;
		const form = await request.formData();
		const current = field(form, 'current');
		const next = field(form, 'password');
		const confirm = field(form, 'confirm');
		const hash = (await getSettings()).passwordHash;
		const result = await limitedCheck(
			event,
			'current password',
			async () => !!hash && (await verifyPassword(current, hash)),
			'The current password is wrong'
		);
		if (!result.ok) return fail(result.status, { error: result.error });
		const problem = passwordProblem(next);
		if (problem) return fail(400, { error: problem });
		if (next !== confirm) return fail(400, { error: "The new passwords don't match" });
		const newHash = await hashPassword(next);
		await updateSettings((s) => {
			s.passwordHash = newHash;
		});
		// Other devices must log in again with the new password.
		await endAllSessions(locals.session?.id);
		redirect(303, '/settings');
	}
};
