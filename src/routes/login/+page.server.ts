import { fail, redirect } from '@sveltejs/kit';
import { clientAddress, safeNext } from '#lib/server/auth/client.js';
import { verifyPassword } from '#lib/server/auth/password.js';
import {
	describeWait,
	globalDelay,
	recordFailure,
	recordSuccess,
	sleep,
	waitFor
} from '#lib/server/auth/rate-limit.js';
import { isHttps } from '#lib/server/request-origin.js';
import { cookieOptions, createSession, SESSION_COOKIE } from '#lib/server/auth/sessions.js';
import { getSettings } from '#lib/server/settings.js';
import { field } from '#lib/forms.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async (event) => {
		const address = clientAddress(event);
		const wait = waitFor(address);
		if (wait > 0)
			return fail(429, { error: `Too many attempts. Try again in ${describeWait(wait)}.` });
		await sleep(globalDelay());

		const form = await event.request.formData();
		const password = field(form, 'password');
		const settings = await getSettings();
		if (!settings.passwordHash) redirect(303, '/setup');

		if (!(await verifyPassword(password, settings.passwordHash))) {
			recordFailure(address);
			return fail(400, { error: 'Wrong password' });
		}
		recordSuccess(address);
		const { token } = await createSession(event.request.headers.get('user-agent'));
		event.cookies.set(SESSION_COOKIE, token, cookieOptions(isHttps(event.request)));
		redirect(303, safeNext(event.url.searchParams.get('next')));
	}
};
