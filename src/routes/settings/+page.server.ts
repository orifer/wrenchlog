import { getPush, notifyAll, removeSubscription } from '#lib/server/push/push.js';
import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { limitedCheck } from '#lib/server/auth/attempts.js';
import { hashPassword, passwordProblem, verifyPassword } from '#lib/server/auth/password.js';
import { endAllSessions, readSessions, SESSION_COOKIE } from '#lib/server/auth/sessions.js';
import { getSettings, updateSettings } from '#lib/server/settings.js';
import { parseTheme, THEME_COOKIE } from '#lib/theme.js';
import { isHttps } from '#lib/server/request-origin.js';
import { field } from '#lib/forms.js';
import { DATE_STYLES, formatDistance, NUMBER_STYLES } from '#lib/format.js';
import { serverTimeZone, todayHere } from '#lib/server/vehicle-page.js';
import {
	DISTANCE_UNITS,
	fromDistance,
	PRESSURE_UNITS,
	toDistance,
	TORQUE_UNITS
} from '#lib/units.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const settings = await getSettings();
	const sessions = await readSessions();
	return {
		timeZone: serverTimeZone(),
		today: todayHere(),
		theme: locals.theme,
		schedule: settings.schedule,
		currency: settings.currency,
		units: settings.units,
		format: settings.format,
		pushDevices: (await getPush()).subscriptions.map((p) => ({
			id: p.id,
			device: p.device,
			createdAt: p.createdAt
		})),
		/** The due-soon distance cap in the chosen unit. */
		capDistance: Math.round(toDistance(settings.schedule.dueSoon.capKm, settings.units.distance)),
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

/** A whole number that must be filled in: an emptied field is refused, not read as 0. */
const whole = (min: number, max: number) =>
	z.string().trim().min(1).pipe(z.coerce.number<string>().int().min(min).max(max));

const scheduleForm = z.object({
	sharePercent: whole(0, 50),
	capKm: whole(0, 100_000),
	capDays: whole(0, 365),
	kmPerDayWindowDays: whole(30, 3650)
});

function isKnownCurrency(code: string): boolean {
	return Intl.supportedValuesOf('currency').includes(code);
}

export const actions: Actions = {
	pushTest: async () => {
		const { delivered, failed } = await notifyAll({
			title: 'Wrenchlog',
			body: 'Test notification: notifications work on this device.',
			url: '/settings'
		});
		if (!delivered && !failed)
			return fail(400, { section: 'push', error: 'No device has notifications on yet.' });
		if (!delivered)
			return fail(502, {
				section: 'push',
				error: 'The push service didn’t take it. The container log has the details.'
			});
		return {
			section: 'push',
			success:
				`Sent to ${delivered} ${delivered === 1 ? 'device' : 'devices'}` +
				(failed ? `; ${failed} couldn’t be reached` : '')
		};
	},

	pushRemove: async ({ request }) => {
		const id = field(await request.formData(), 'id');
		const sub = (await getPush()).subscriptions.find((p) => p.id === id);
		if (sub) await removeSubscription(sub.endpoint);
		return { section: 'push', success: 'Removed' };
	},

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
				error: 'Fill in every field with a whole number within the allowed range.'
			});
		}
		const v = parsed.data;
		const unit = (await getSettings()).units.distance;
		if (fromDistance(v.capKm, unit) > 100_000) {
			return fail(400, {
				section: 'schedule',
				error: `Keep the distance limit at ${formatDistance(100_000, unit)} or less.`
			});
		}
		await updateSettings((s) => {
			const capKm = fromDistance(v.capKm, s.units.distance);
			s.schedule.dueSoon = { share: v.sharePercent / 100, capKm, capDays: v.capDays };
			s.schedule.kmPerDayWindowDays = v.kmPerDayWindowDays;
		});
		return { section: 'schedule', success: 'Saved' };
	},

	units: async ({ request }) => {
		const form = await request.formData();
		const currency = field(form, 'currency').trim().toUpperCase();
		if (!/^[A-Z]{3}$/.test(currency) || !isKnownCurrency(currency)) {
			return fail(400, {
				section: 'units',
				error: 'Use a three-letter currency code such as EUR or USD'
			});
		}
		const pick = <T extends string>(name: string, options: readonly T[]): T | undefined =>
			options.find((o) => o === field(form, name));
		const distance = pick('distance', DISTANCE_UNITS);
		const pressure = pick('pressure', PRESSURE_UNITS);
		const torque = pick('torque', TORQUE_UNITS);
		if (!distance || !pressure || !torque) {
			return fail(400, { section: 'units', error: 'Pick a unit for each' });
		}
		await updateSettings((s) => {
			s.currency = currency;
			s.units = { distance, pressure, torque };
		});
		return { section: 'units', success: 'Saved' };
	},

	format: async ({ request }) => {
		const form = await request.formData();
		const numbers = NUMBER_STYLES.find((o) => o === field(form, 'numbers'));
		const dates = DATE_STYLES.find((o) => o === field(form, 'dates'));
		if (!numbers || !dates) {
			return fail(400, { section: 'format', error: 'Pick a way for each' });
		}
		await updateSettings((s) => {
			s.format = { numbers, dates };
		});
		return { section: 'format', success: 'Saved' };
	},

	password: async (event) => {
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
		if (!result.ok) return fail(result.status, { section: 'password', error: result.error });
		const problem = passwordProblem(next);
		if (problem) return fail(400, { section: 'password', error: problem });
		if (next !== confirm)
			return fail(400, { section: 'password', error: "The new passwords don't match" });
		const newHash = await hashPassword(next);
		await updateSettings((s) => {
			s.passwordHash = newHash;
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
