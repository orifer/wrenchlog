import { isHttps } from '#lib/server/request-origin.js';
import { fail, redirect } from '@sveltejs/kit';
import { clientAddress } from '#lib/server/auth/client.js';
import { hashPassword, passwordProblem } from '#lib/server/auth/password.js';
import {
	describeWait,
	globalDelay,
	recordFailure,
	recordSuccess,
	sleep,
	waitFor
} from '#lib/server/auth/rate-limit.js';
import {
	cookieOptions,
	createSession,
	endAllSessions,
	SESSION_COOKIE
} from '#lib/server/auth/sessions.js';
import {
	checkSetupCode,
	clearSetupCode,
	createSetupCode,
	formatSetupCode,
	hasSetupCode
} from '#lib/server/auth/setup-code.js';
import { updateSettings } from '#lib/server/settings.js';
import { field } from '#lib/forms.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	if (!hasSetupCode()) {
		// Normally printed at start-up; make sure there's always one to enter.
		console.log(`Wrenchlog setup code: ${formatSetupCode(createSetupCode())}`);
	}
	return {};
};

export const actions: Actions = {
	default: async (event) => {
		const address = clientAddress(event);
		const wait = waitFor(address);
		if (wait > 0)
			return fail(429, { error: `Too many attempts. Try again in ${describeWait(wait)}.` });
		await sleep(globalDelay());

		const form = await event.request.formData();
		const code = field(form, 'code');
		const password = field(form, 'password');
		const confirm = field(form, 'confirm');

		if (!checkSetupCode(code)) {
			recordFailure(address);
			return fail(400, { error: 'That setup code is wrong. Copy it from the container log.' });
		}
		const problem = passwordProblem(password);
		if (problem) return fail(400, { error: problem });
		if (password !== confirm) return fail(400, { error: "The passwords don't match" });

		const hash = await hashPassword(password);
		const claimed = await updateSettings((settings) => {
			if (settings.passwordHash) return false;
			settings.passwordHash = hash;
			return true;
		});
		if (!claimed) redirect(303, '/login');

		clearSetupCode();
		recordSuccess(address);
		// After a reset (password removed by hand), devices logged in before must log in again.
		await endAllSessions();
		const { token } = await createSession(event.request.headers.get('user-agent'));
		event.cookies.set(SESSION_COOKIE, token, cookieOptions(isHttps(event.request)));
		redirect(303, '/');
	}
};
