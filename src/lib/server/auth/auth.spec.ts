import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { hashPassword, passwordProblem, verifyPassword } from './password';
import { globalDelay, recordFailure, recordSuccess, resetRateLimits, waitFor } from './rate-limit';
import { checkSetupCode, clearSetupCode, createSetupCode, formatSetupCode } from './setup-code';
import {
	createSession,
	describeDevice,
	endAllSessions,
	endSession,
	readSessions,
	validateSession
} from './sessions';
import { safeNext } from './client';

let dir: string;
beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), 'wl-auth-'));
	process.env.DATA_DIR = dir;
	resetRateLimits();
});
afterEach(async () => {
	vi.useRealTimers();
	await rm(dir, { recursive: true, force: true });
	delete process.env.DATA_DIR;
});

describe('password', () => {
	it('hashes and verifies', async () => {
		const hash = await hashPassword('correct horse battery');
		expect(hash.startsWith('scrypt$')).toBe(true);
		expect(hash).not.toContain('correct');
		expect(await verifyPassword('correct horse battery', hash)).toBe(true);
		expect(await verifyPassword('wrong horse battery', hash)).toBe(false);
		expect(await verifyPassword('anything', 'garbage')).toBe(false);
	});

	it('checks length', () => {
		expect(passwordProblem('short')).toMatch(/at least/);
		expect(passwordProblem('long enough pass')).toBeNull();
	});
});

describe('sessions', () => {
	it('stores only a hash of the token', async () => {
		const { token, session } = await createSession('Mozilla/5.0 (iPhone) Safari/605');
		expect(session.id).not.toBe(token);
		expect(session.device).toBe('Safari on iPhone');
		expect((await validateSession(token))?.session.id).toBe(session.id);
		expect(await validateSession('not-a-token')).toBeNull();
		expect(await validateSession(undefined)).toBeNull();
	});

	it('renews at most once a day and expires after 90 days unused', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2027-01-01T10:00:00Z'));
		const { token } = await createSession(null);
		expect((await validateSession(token))?.renewed).toBe(false);

		vi.setSystemTime(new Date('2027-01-03T10:00:00Z'));
		const renewed = await validateSession(token);
		expect(renewed?.renewed).toBe(true);
		expect(renewed?.session.expiresAt).toBe('2027-04-03T10:00:00.000Z');

		vi.setSystemTime(new Date('2027-04-04T10:00:00Z'));
		expect(await validateSession(token)).toBeNull();
	});

	it('logs out one device or all of them', async () => {
		const a = await createSession(null);
		const b = await createSession(null);
		const c = await createSession(null);
		await endSession(a.token);
		expect(await validateSession(a.token)).toBeNull();
		await endAllSessions(b.session.id);
		expect((await readSessions()).map((s) => s.id)).toEqual([b.session.id]);
		await endAllSessions();
		expect(await validateSession(b.token)).toBeNull();
		expect(await validateSession(c.token)).toBeNull();
	});

	it('names devices', () => {
		expect(describeDevice(null)).toBe('Unknown device');
		expect(describeDevice('Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537')).toBe(
			'Chrome on Android'
		);
	});
});

describe('rate limit', () => {
	it('lets a few mistakes through, then makes the address wait longer each time', () => {
		const t = 1_000_000;
		for (let i = 0; i < 4; i++) recordFailure('1.2.3.4', t);
		expect(waitFor('1.2.3.4', t)).toBe(0);
		recordFailure('1.2.3.4', t);
		expect(waitFor('1.2.3.4', t)).toBe(60_000);
		recordFailure('1.2.3.4', t);
		expect(waitFor('1.2.3.4', t)).toBe(120_000);
		expect(waitFor('5.6.7.8', t)).toBe(0);
		expect(globalDelay(t)).toBe(600);
		recordSuccess('1.2.3.4');
		expect(waitFor('1.2.3.4', t)).toBe(0);
	});
});

describe('setup code', () => {
	it('accepts the printed code in any case, with or without the dash', () => {
		const code = createSetupCode();
		expect(checkSetupCode(formatSetupCode(code).toLowerCase())).toBe(true);
		expect(checkSetupCode('AAAA-AAAA')).toBe(false);
		clearSetupCode();
		expect(checkSetupCode(code)).toBe(false);
	});
});

describe('safeNext', () => {
	it('only allows paths on this site', () => {
		expect(safeNext('/v/bike?x=1')).toBe('/v/bike?x=1');
		for (const bad of ['//evil.com', 'https://evil.com', '/\\evil.com', '', null])
			expect(safeNext(bad)).toBe('/');
	});
});
