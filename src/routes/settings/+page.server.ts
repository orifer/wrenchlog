import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { hashPassword, passwordProblem, verifyPassword } from '#lib/server/auth/password.js';
import { endAllSessions, readSessions, SESSION_COOKIE } from '#lib/server/auth/sessions.js';
import { getSettings, updateSettings } from '#lib/server/settings.js';
import { parseTheme, THEME_COOKIE } from '#lib/theme.js';
import { isHttps } from '#lib/server/request-origin.js';
import { field } from '#lib/forms.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const settings = await getSettings();
	const sessions = await readSessions();
	return {
		theme: locals.theme,
		schedule: settings.schedule,
		currency: settings.currency,
		devices: sessions
			.map((s) => ({
				id: s.id,
				device: s.device,
				lastSeenAt: s.lastSeenAt,
				current: s.id === locals.session?.id
			}))
			.sort(
				(a, b) => Number(b.current) - Number(a.current) || b.lastSeenAt.localeCompare(a.lastSeenAt)
			)
	};
};

const scheduleForm = z.object({
	sharePercent: z.coerce.number().int().min(0).max(50),
	capKm: z.coerce.number().int().min(0).max(100_000),
	capDays: z.coerce.number().int().min(0).max(365),
	kmPerDayWindowDays: z.coerce.number().int().min(30).max(3650)
});

function isKnownCurrency(code: string): boolean {
	return Intl.supportedValuesOf('currency').includes(code);
}

export const actions: Actions = {
	theme: async ({ request, cookies }) => {
		const form = await request.formData();
		const theme = parseTheme(field(form, 'theme'));
		cookies.set(THEME_COOKIE, theme, {
			path: '/',
			httpOnly: false,
			secure: isHttps(request),
			sameSite: 'lax',
			maxAge: 60 * 60 * 24 * 365 * 5
		});
		return { section: 'theme', theme };
	},

	schedule: async ({ request }) => {
		const parsed = scheduleForm.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) {
			return fail(400, {
				section: 'schedule',
				error: 'Check the values: whole numbers within the allowed range.'
			});
		}
		const v = parsed.data;
		await updateSettings((s) => {
			s.schedule.dueSoon = { share: v.sharePercent / 100, capKm: v.capKm, capDays: v.capDays };
			s.schedule.kmPerDayWindowDays = v.kmPerDayWindowDays;
		});
		return { section: 'schedule', success: 'Saved' };
	},

	currency: async ({ request }) => {
		const currency = field(await request.formData(), 'currency')
			.trim()
			.toUpperCase();
		if (!/^[A-Z]{3}$/.test(currency) || !isKnownCurrency(currency)) {
			return fail(400, {
				section: 'currency',
				error: 'Use a three-letter code such as EUR or USD'
			});
		}
		await updateSettings((s) => {
			s.currency = currency;
		});
		return { section: 'currency', success: 'Saved' };
	},

	password: async ({ request, locals }) => {
		const form = await request.formData();
		const current = field(form, 'current');
		const next = field(form, 'password');
		const confirm = field(form, 'confirm');
		const settings = await getSettings();
		if (!settings.passwordHash || !(await verifyPassword(current, settings.passwordHash))) {
			return fail(400, { section: 'password', error: 'The current password is wrong' });
		}
		const problem = passwordProblem(next);
		if (problem) return fail(400, { section: 'password', error: problem });
		if (next !== confirm)
			return fail(400, { section: 'password', error: "The new passwords don't match" });
		const hash = await hashPassword(next);
		await updateSettings((s) => {
			s.passwordHash = hash;
		});
		// Other devices must log in again with the new password.
		await endAllSessions(locals.session?.id);
		return {
			section: 'password',
			success: 'Password changed. Other devices have been logged out.'
		};
	},

	logoutOthers: async ({ locals }) => {
		await endAllSessions(locals.session?.id);
		return { section: 'devices', success: 'Other devices have been logged out.' };
	},

	logoutAll: async ({ cookies, request }) => {
		await endAllSessions();
		cookies.delete(SESSION_COOKIE, { path: '/', secure: isHttps(request) });
		redirect(303, '/login');
	}
};
