import { createECDH, createPublicKey, randomBytes, verify } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
// @ts-expect-error -- test-only reference implementation, no types
import ece_ from 'http_ece';
import { planAlerts } from '../../domain/alerts';
import { DEFAULT_SCHEDULE_SETTINGS } from '../../schemas/settings';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema } from '../../schemas/vehicle';
import { createVehicle } from '../vehicles';
import {
	addSubscription,
	getPush,
	notifyAll,
	runDailyCheck,
	sendRetries,
	vapidPublicKey
} from './push';
import { encryptPayload, generateVapidKeys, isPushEndpoint, vapidAuthorization } from './webpush';

/** The reference implementation's decrypt, typed for this test. */
const ece = ece_ as {
	decrypt(
		body: Buffer,
		params: { version: string; privateKey: unknown; authSecret: string }
	): Buffer;
};

// Made-up example data only.
function device() {
	const ecdh = createECDH('prime256v1');
	ecdh.generateKeys();
	const auth = randomBytes(16);
	return {
		ecdh,
		auth,
		keys: { p256dh: ecdh.getPublicKey().toString('base64url'), auth: auth.toString('base64url') }
	};
}

describe('web push encryption', () => {
	it('is read by the reference aes128gcm implementation', () => {
		const d = device();
		const body = encryptPayload('{"title":"Oil – renew"}', d.keys);
		const plain = ece.decrypt(body, {
			version: 'aes128gcm',
			privateKey: d.ecdh,
			authSecret: d.auth.toString('base64url')
		});
		expect(plain.toString('utf8')).toBe('{"title":"Oil – renew"}');
	});

	it('signs a VAPID token the public key verifies', () => {
		const keys = generateVapidKeys();
		const header = vapidAuthorization('https://push.example.test/abc', keys, 'https://x.test', 0);
		const [, token, k] = /^vapid t=([^,]+), k=(.+)$/.exec(header)!;
		expect(k).toBe(keys.publicKey);
		const [h, c, s] = token.split('.');
		expect(JSON.parse(Buffer.from(c, 'base64url').toString())).toEqual({
			aud: 'https://push.example.test',
			exp: 12 * 60 * 60,
			sub: 'https://x.test'
		});
		const pub = Buffer.from(keys.publicKey, 'base64url');
		const key = createPublicKey({
			format: 'jwk',
			key: {
				kty: 'EC',
				crv: 'P-256',
				x: pub.subarray(1, 33).toString('base64url'),
				y: pub.subarray(33).toString('base64url')
			}
		});
		const ok = verify(
			'sha256',
			Buffer.from(`${h}.${c}`),
			{ key, dsaEncoding: 'ieee-p1363' },
			Buffer.from(s, 'base64url')
		);
		expect(ok).toBe(true);
	});

	it('only accepts https push services', () => {
		expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/x')).toBe(true);
		expect(isPushEndpoint('http://192.168.1.2/x')).toBe(false);
		expect(isPushEndpoint('https://user:pw@example.test/')).toBe(false);
		expect(isPushEndpoint('nope')).toBe(false);
	});
});

const TODAY = '2027-06-01';
function bike(name: string, status: 'active' | 'archived' = 'active') {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v1',
			type: 'motorcycle',
			name,
			status,
			createdAt: '2027-01-01T00:00:00.000Z',
			updatedAt: '2027-01-01T00:00:00.000Z'
		},
		odometer: [{ id: 'r1', date: TODAY, km: 10_000 }],
		tasks: [
			{ id: 'oil', groupId: null, name: 'Oil', intervalKm: 1000, baseline: { km: 8800 }, order: 0 },
			{
				id: 'chain',
				groupId: null,
				name: 'Chain',
				intervalKm: 1000,
				baseline: { km: 9050 },
				order: 1
			},
			{
				id: 'far',
				groupId: null,
				name: 'Coolant',
				intervalKm: 20_000,
				baseline: { km: 9000 },
				order: 2
			}
		]
	});
}

describe('planning alerts', () => {
	const vehicles = [
		{ slug: 'test-bike', file: bike('Test bike') },
		{ slug: 'old-bike', file: bike('Old bike', 'archived') }
	];

	it('sends one message per active vehicle, overdue first', () => {
		const { messages } = planAlerts(vehicles, DEFAULT_SCHEDULE_SETTINGS, TODAY, 'km', {});
		expect(messages).toHaveLength(1);
		expect(messages[0].title).toBe('Test bike: 1 overdue, 1 due soon');
		expect(messages[0].body).toBe('Oil: overdue by 200 km\nChain: due in 50 km');
		expect(messages[0].url).toBe('/v/test-bike');
	});

	it("doesn't send the same thing twice", () => {
		const first = planAlerts(vehicles, DEFAULT_SCHEDULE_SETTINGS, TODAY, 'km', {});
		const again = planAlerts(
			vehicles,
			DEFAULT_SCHEDULE_SETTINGS,
			TODAY,
			'km',
			first.messages[0].markers
		);
		expect(again.messages).toHaveLength(0);
		expect(again.keep).toEqual(first.messages[0].markers);
	});

	it('sends again when a due-soon task becomes overdue', () => {
		const first = planAlerts(vehicles, DEFAULT_SCHEDULE_SETTINGS, TODAY, 'km', {});
		const later = bike('Test bike');
		later.odometer.push({ id: 'r2', date: TODAY, km: 10_100, source: 'manual' });
		const { messages } = planAlerts(
			[{ slug: 'test-bike', file: later }],
			DEFAULT_SCHEDULE_SETTINGS,
			TODAY,
			'km',
			first.messages[0].markers
		);
		expect(messages[0].body).toBe('Chain: overdue by 50 km');
	});
});

describe('cost reminders', () => {
	// Made-up costs: one comes up in 4 days, one has passed, one is months away.
	function withCosts(name: string, status: 'active' | 'archived' = 'active') {
		const file = bike(name, status);
		file.costs = [
			{
				id: 'ins',
				title: 'Insurance',
				category: 'Insurance',
				amount: 310,
				date: '2026-06-05',
				recurrence: 'yearly',
				notes: '',
				remindDays: 7
			},
			{
				id: 'gone',
				title: '',
				category: 'Road tax',
				amount: 40,
				date: '2027-05-20',
				recurrence: 'once',
				notes: '',
				remindDays: 30
			},
			{
				id: 'later',
				title: 'Club fee',
				category: 'Other',
				amount: 25,
				date: '2026-08-01',
				recurrence: 'yearly',
				notes: '',
				remindDays: 7
			},
			{
				id: 'quiet',
				title: 'Parking',
				category: 'Other',
				amount: 60,
				date: '2026-06-03',
				recurrence: 'monthly',
				notes: ''
			}
		];
		return file;
	}

	it('adds a line for a cost coming up within its reminder, never one gone by', () => {
		const { messages } = planAlerts(
			[
				{ slug: 'test-bike', file: withCosts('Test bike') },
				{ slug: 'old-bike', file: withCosts('Old bike', 'archived') }
			],
			DEFAULT_SCHEDULE_SETTINGS,
			TODAY,
			'km',
			{},
			'EUR'
		);
		expect(messages).toHaveLength(1);
		expect(messages[0].title).toBe('Test bike: 1 overdue, 1 due soon, 1 payment coming up');
		expect(messages[0].body).toBe(
			'Oil: overdue by 200 km\nChain: due in 50 km\nInsurance: €310.00 due in 4 days'
		);
		expect(messages[0].markers['test-bike/cost:ins']).toBe('2027-06-05');
	});

	it('reminds once for each time it comes up', () => {
		const vehicles = [{ slug: 'test-bike', file: withCosts('Test bike') }];
		const first = planAlerts(vehicles, DEFAULT_SCHEDULE_SETTINGS, TODAY, 'km', {}, 'EUR');
		const sent = first.messages[0].markers;
		const again = planAlerts(vehicles, DEFAULT_SCHEDULE_SETTINGS, '2027-06-04', 'km', sent, 'EUR');
		expect(again.messages).toHaveLength(0);
		expect(again.keep['test-bike/cost:ins']).toBe('2027-06-05');
		// Gone by: the marker is dropped. A year on, it comes up again.
		const after = planAlerts(vehicles, DEFAULT_SCHEDULE_SETTINGS, '2027-06-06', 'km', sent, 'EUR');
		expect(after.keep).not.toHaveProperty('test-bike/cost:ins');
		const next = planAlerts(vehicles, DEFAULT_SCHEDULE_SETTINGS, '2028-06-01', 'km', sent, 'EUR');
		expect(next.messages[0].body).toContain('Insurance: €310.00 due in 4 days');
	});

	it('opens the costs when only a payment is coming up', () => {
		const file = withCosts('Test bike');
		file.tasks = [];
		const { messages } = planAlerts(
			[{ slug: 'test-bike', file }],
			DEFAULT_SCHEDULE_SETTINGS,
			'2027-06-05',
			'km',
			{},
			'EUR'
		);
		expect(messages[0]).toMatchObject({
			title: 'Test bike: 1 payment coming up',
			body: 'Insurance: €310.00 due today',
			url: '/v/test-bike/costs'
		});
	});
});

describe('the daily check', () => {
	let dir: string;
	beforeEach(async () => {
		dir = await mkdtemp(join(tmpdir(), 'wl-push-'));
		process.env.DATA_DIR = dir;
	});
	afterEach(async () => {
		await rm(dir, { recursive: true, force: true });
		delete process.env.DATA_DIR;
	});

	function fakeService(statusFor: (url: string) => number) {
		const calls: { url: string; headers: Record<string, string> }[] = [];
		const fetchImpl = (url: string, init: RequestInit) => {
			calls.push({ url, headers: init.headers as Record<string, string> });
			return Promise.resolve(new Response(null, { status: statusFor(url) }));
		};
		return { calls, fetchImpl };
	}

	it('marks nothing without devices, then sends once and drops gone devices', async () => {
		await createVehicle(bike('Test bike'));
		expect(await runDailyCheck(TODAY)).toEqual({ sent: 0, complete: true });
		expect((await getPush()).sent).toEqual({});

		await vapidPublicKey();
		await addSubscription(
			{ endpoint: 'https://push.example.test/a', keys: device().keys },
			'Phone',
			'https://wl.example.test'
		);
		await addSubscription(
			{ endpoint: 'https://push.example.test/gone', keys: device().keys },
			'Old',
			'https://wl.example.test'
		);
		const service = fakeService((url) => (url.endsWith('/gone') ? 410 : 201));
		expect(await runDailyCheck(TODAY, service.fetchImpl)).toEqual({ sent: 1, complete: true });
		expect(service.calls).toHaveLength(2);
		expect(service.calls[0].headers['content-encoding']).toBe('aes128gcm');
		expect(service.calls[0].headers.authorization).toMatch(/^vapid t=.+, k=/);

		const push = await getPush();
		expect(push.subscriptions.map((s) => s.device)).toEqual(['Phone']);
		expect(Object.keys(push.sent).length).toBe(2);
		expect(push.lastCheck).toBe(TODAY);

		// The next day: nothing new.
		const quiet = fakeService(() => 201);
		expect(await runDailyCheck('2027-06-02', quiet.fetchImpl)).toEqual({
			sent: 0,
			complete: true
		});
		expect(quiet.calls).toHaveLength(0);
	});

	it('keeps the marker unsent when no device got it', async () => {
		await createVehicle(bike('Test bike'));
		await vapidPublicKey();
		await addSubscription(
			{ endpoint: 'https://push.example.test/a', keys: device().keys },
			'Phone',
			'https://wl.example.test'
		);
		const down = fakeService(() => 500);
		expect(await runDailyCheck(TODAY, down.fetchImpl)).toEqual({ sent: 0, complete: false });
		expect((await getPush()).sent).toEqual({});
		expect((await getPush()).lastCheck).toBeUndefined();
		expect((await getPush()).subscriptions).toHaveLength(1);
		const r = await notifyAll(
			{ title: 't', body: 'b', url: '/' },
			fakeService(() => 201).fetchImpl
		);
		expect(r).toEqual({ delivered: 1, failed: 0, failedEndpoints: [] });
	});

	it('tries a device again when it missed an alert another device got', async () => {
		await createVehicle(bike('Test bike'));
		await vapidPublicKey();
		for (const name of ['a', 'b']) {
			await addSubscription(
				{ endpoint: `https://push.example.test/${name}`, keys: device().keys },
				name,
				'https://wl.example.test'
			);
		}
		const half = fakeService((url) => (url.endsWith('/b') ? 503 : 201));
		expect(await runDailyCheck(TODAY, half.fetchImpl)).toEqual({ sent: 1, complete: true });
		expect((await getPush()).retries).toMatchObject([
			{ endpoints: ['https://push.example.test/b'], day: TODAY }
		]);

		const back = fakeService(() => 201);
		expect(await sendRetries(TODAY, back.fetchImpl)).toEqual({ delivered: 1 });
		expect(back.calls.map((c) => c.url)).toEqual(['https://push.example.test/b']);
		expect((await getPush()).retries).toEqual([]);
	});
});
