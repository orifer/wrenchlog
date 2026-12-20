/**
 * Push notifications: the server's keys, each device's subscription and what
 * was already sent, kept in DATA_DIR/push.json (never in a vehicle file, so
 * nothing of it travels in an export).
 */

import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { planAlerts } from '../../domain/alerts';
import { daysBetween } from '../../domain/dates';
import { getSettings } from '../settings';
import { pushPath } from '../storage/paths';
import { JsonStore } from '../storage/store';
import { todayHere } from '../vehicle-page';
import { listVehicles } from '../vehicles';
import {
	generateVapidKeys,
	isPushEndpoint,
	sendPush,
	type Fetch,
	type PushTarget,
	type VapidKeys
} from './webpush';

const PUSH_SCHEMA_VERSION = 1;
const b64url = z
	.string()
	.regex(/^[A-Za-z0-9_-]+$/)
	.max(200);

const subscriptionSchema = z.object({
	id: z.string(),
	endpoint: z.string().max(2000).refine(isPushEndpoint),
	keys: z.object({ p256dh: b64url, auth: b64url }),
	/** A short description of the device, from its browser. */
	device: z.string().max(80).default(''),
	createdAt: z.iso.datetime()
});

const pushFileSchema = z.object({
	schemaVersion: z.literal(PUSH_SCHEMA_VERSION),
	vapid: z.object({ publicKey: b64url, privateKey: b64url }).optional(),
	/** An https address of this app, sent to push services to say who's sending. */
	subject: z.string().max(200).optional(),
	subscriptions: z.array(subscriptionSchema).max(50).default([]),
	/** "slug/taskId" → the status and due point already sent. */
	sent: z.record(z.string(), z.string()).default({}),
	/** The day of the last daily check that reached a device with every alert. */
	lastCheck: z.string().optional(),
	/** Alerts some devices got and others didn't, to send again to those. */
	retries: z
		.array(
			z.object({
				title: z.string().max(200),
				body: z.string().max(2000),
				url: z.string().max(500),
				endpoints: z.array(z.string().max(2000)).max(50),
				day: z.string()
			})
		)
		.max(100)
		.default([])
});

export type PushFile = z.infer<typeof pushFileSchema>;
export type StoredSubscription = z.infer<typeof subscriptionSchema>;

const store = new JsonStore('push', pushFileSchema, PUSH_SCHEMA_VERSION, {
	rebuildIfDamaged: true
});
const initial = (): PushFile => pushFileSchema.parse({ schemaVersion: PUSH_SCHEMA_VERSION });

/** Used when no https address of the app is known. Apple refuses http and localhost. */
const FALLBACK_SUBJECT = 'https://github.com/orifer/wrenchlog';

export async function getPush(): Promise<PushFile> {
	return (await store.read(pushPath())) ?? initial();
}

async function updatePush<R>(change: (file: PushFile) => R): Promise<R> {
	return (await store.update(pushPath(), initial, change)).result;
}

/** The server's public key for devices to subscribe with. Made on first use. */
export async function vapidPublicKey(): Promise<string> {
	const existing = (await getPush()).vapid;
	if (existing) return existing.publicKey;
	return updatePush((file) => {
		file.vapid ??= generateVapidKeys();
		return file.vapid.publicKey;
	});
}

function subjectFor(file: PushFile): string {
	const origin = process.env.ORIGIN;
	if (origin?.startsWith('https://')) return new URL(origin).origin;
	return file.subject ?? FALLBACK_SUBJECT;
}

export const subscriptionInput = z.object({
	endpoint: z.string().max(2000).refine(isPushEndpoint, 'Not a push service address'),
	keys: z.object({ p256dh: b64url, auth: b64url })
});

/** Saves a device's subscription; the same endpoint again replaces it. */
export async function addSubscription(
	input: z.infer<typeof subscriptionInput>,
	device: string,
	origin: string
): Promise<void> {
	await updatePush((file) => {
		file.subscriptions = file.subscriptions.filter((s) => s.endpoint !== input.endpoint);
		file.subscriptions.push({
			id: randomBytes(8).toString('hex'),
			endpoint: input.endpoint,
			keys: input.keys,
			device: device.slice(0, 80),
			createdAt: new Date().toISOString()
		});
		if (origin.startsWith('https://')) file.subject = origin;
		// At most 50 devices: the oldest go first.
		file.subscriptions = file.subscriptions.slice(-50);
	});
}

export async function removeSubscription(endpoint: string): Promise<void> {
	await updatePush((file) => {
		file.subscriptions = file.subscriptions.filter((s) => s.endpoint !== endpoint);
	});
}

export interface Notification {
	title: string;
	body: string;
	url: string;
}

/**
 * Sends one notification to every device. Subscriptions the push service says
 * are gone (404, 410) are removed.
 */
export async function notifyAll(
	notification: Notification,
	fetchImpl?: Fetch,
	/** Only these devices (by endpoint); all of them when left out. */
	only?: string[]
): Promise<{ delivered: number; failed: number; failedEndpoints: string[] }> {
	const file = await getPush();
	const targets = only
		? file.subscriptions.filter((s) => only.includes(s.endpoint))
		: file.subscriptions;
	if (!file.vapid || !targets.length) return { delivered: 0, failed: 0, failedEndpoints: [] };
	const vapid: VapidKeys = file.vapid;
	const subject = subjectFor(file);
	const payload = JSON.stringify(notification);
	let delivered = 0;
	let failed = 0;
	const gone: string[] = [];
	const failedEndpoints: string[] = [];
	await Promise.all(
		targets.map(async (s) => {
			const target: PushTarget = { endpoint: s.endpoint, keys: s.keys };
			try {
				const status = await sendPush(target, payload, vapid, subject, fetchImpl);
				if (status >= 200 && status < 300) delivered++;
				else {
					failed++;
					if (status === 404 || status === 410) gone.push(s.endpoint);
					else {
						failedEndpoints.push(s.endpoint);
						console.warn(`Wrenchlog: a push service answered ${status} for ${s.device}.`);
					}
				}
			} catch (error) {
				failed++;
				failedEndpoints.push(s.endpoint);
				console.warn(`Wrenchlog: couldn't reach the push service for ${s.device}:`, error);
			}
		})
	);
	if (gone.length) {
		await updatePush((f) => {
			f.subscriptions = f.subscriptions.filter((s) => !gone.includes(s.endpoint));
		});
	}
	return { delivered, failed, failedEndpoints };
}

/**
 * The daily check: one notification per vehicle with tasks that became due
 * soon or overdue since the last one. Nothing is marked as sent unless a
 * device got it, so turning notifications on later still tells you. The day
 * counts as checked only when every alert reached a device; devices that
 * missed an alert others got are tried again later (see `sendRetries`).
 */
export async function runDailyCheck(
	today: string = todayHere(),
	fetchImpl?: Fetch
): Promise<{ sent: number; complete: boolean }> {
	const push = await getPush();
	if (!push.subscriptions.length) {
		await updatePush((f) => void (f.lastCheck = today));
		return { sent: 0, complete: true };
	}
	const [{ vehicles, broken }, settings] = await Promise.all([listVehicles(), getSettings()]);
	const { messages, keep } = planAlerts(
		vehicles,
		settings.schedule,
		today,
		settings.units.distance,
		push.sent,
		settings.currency
	);
	const sent: Record<string, string> = { ...keep };
	const retries: PushFile['retries'] = [];
	let count = 0;
	let complete = true;
	for (const m of messages) {
		const notification = { title: m.title, body: m.body, url: m.url };
		const { delivered, failedEndpoints } = await notifyAll(notification, fetchImpl);
		if (delivered) {
			Object.assign(sent, m.markers);
			count++;
			if (failedEndpoints.length)
				retries.push({ ...notification, endpoints: failedEndpoints, day: today });
		} else {
			complete = false;
		}
	}
	// Markers of vehicles that couldn't be read this time stay.
	const unreadable = new Set(broken.map((b) => b.slug));
	for (const [key, marker] of Object.entries(push.sent)) {
		if (unreadable.has(key.slice(0, key.indexOf('/')))) sent[key] = marker;
	}
	await updatePush((f) => {
		f.sent = sent;
		if (complete) f.lastCheck = today;
		f.retries = [...f.retries, ...retries].slice(-100);
	});
	return { sent: count, complete };
}

/** How long a missed alert is tried again: today and tomorrow. */
const RETRY_DAYS = 2;

/** Sends alerts again to the devices that missed them, while they're recent. */
export async function sendRetries(
	today: string = todayHere(),
	fetchImpl?: Fetch
): Promise<{ delivered: number }> {
	const { retries } = await getPush();
	if (!retries.length) return { delivered: 0 };
	let delivered = 0;
	const left: PushFile['retries'] = [];
	for (const r of retries) {
		if (daysBetween(r.day, today) >= RETRY_DAYS) continue;
		const result = await notifyAll(
			{ title: r.title, body: r.body, url: r.url },
			fetchImpl,
			r.endpoints
		);
		delivered += result.delivered;
		if (result.failedEndpoints.length) left.push({ ...r, endpoints: result.failedEndpoints });
	}
	await updatePush((f) => void (f.retries = left));
	return { delivered };
}

/** Local hour from which the daily check runs. */
const CHECK_HOUR = 9;
const HOUR_MS = 60 * 60 * 1000;
let timer: ReturnType<typeof setInterval> | undefined;

/** Runs the daily check once a day, from 9:00 in the container's time zone. */
export function startPushTimer(): void {
	if (timer) return;
	// After a check or retry that didn't reach every device, wait an hour before the next try.
	let nextTry = 0;
	const tick = async () => {
		try {
			if (Date.now() < nextTry) return;
			const today = todayHere();
			const { lastCheck, retries } = await getPush();
			let again = false;
			if (retries.length) {
				await sendRetries(today);
				again = (await getPush()).retries.length > 0;
			}
			if (lastCheck !== today && new Date().getHours() >= CHECK_HOUR) {
				again = !(await runDailyCheck(today)).complete || again;
			}
			nextTry = again ? Date.now() + HOUR_MS : 0;
		} catch (error) {
			nextTry = Date.now() + HOUR_MS;
			console.error('Wrenchlog: the daily notification check failed:', error);
		}
	};
	const run = () => void tick();
	setTimeout(run, 60_000).unref();
	timer = setInterval(run, HOUR_MS / 4);
	timer.unref();
}
