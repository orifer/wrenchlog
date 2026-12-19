import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { sessionsPath } from '../storage/paths';
import { JsonStore } from '../storage/store';

export const SESSION_COOKIE = 'wl-session';
export const SESSION_DAYS = 90;
const DAY_MS = 86_400_000;
const SESSION_MS = SESSION_DAYS * DAY_MS;
/** A session's expiry is pushed back at most once a day, to avoid a write on every request. */
const RENEW_AFTER_MS = DAY_MS;

const SESSIONS_SCHEMA_VERSION = 1;

const sessionSchema = z.object({
	/** SHA-256 of the cookie token. The token itself is never stored. */
	id: z.string().regex(/^[0-9a-f]{64}$/),
	createdAt: z.iso.datetime(),
	lastSeenAt: z.iso.datetime(),
	expiresAt: z.iso.datetime(),
	/** A short description of the device, from its browser. */
	device: z.string().max(80).default('')
});

const sessionsFileSchema = z.object({
	schemaVersion: z.literal(SESSIONS_SCHEMA_VERSION),
	sessions: z.array(sessionSchema).default([])
});

export type Session = z.infer<typeof sessionSchema>;

const store = new JsonStore('sessions', sessionsFileSchema, SESSIONS_SCHEMA_VERSION, {
	rebuildIfDamaged: true
});
const initial = () => ({ schemaVersion: SESSIONS_SCHEMA_VERSION as 1, sessions: [] });

function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

function isLive(session: Session, now: number): boolean {
	return Date.parse(session.expiresAt) > now;
}

export async function readSessions(): Promise<Session[]> {
	const file = await store.read(sessionsPath());
	const now = Date.now();
	return (file?.sessions ?? []).filter((s) => isLive(s, now));
}

/** "Safari on iPhone" style label from a user agent string. */
export function describeDevice(userAgent: string | null): string {
	if (!userAgent) return 'Unknown device';
	const browser = /Edg\//.test(userAgent)
		? 'Edge'
		: /Firefox\//.test(userAgent)
			? 'Firefox'
			: /Chrome\//.test(userAgent)
				? 'Chrome'
				: /Safari\//.test(userAgent)
					? 'Safari'
					: 'Browser';
	const os = /iPhone/.test(userAgent)
		? 'iPhone'
		: /iPad/.test(userAgent)
			? 'iPad'
			: /Android/.test(userAgent)
				? 'Android'
				: /Mac OS X/.test(userAgent)
					? 'Mac'
					: /Windows/.test(userAgent)
						? 'Windows'
						: /Linux/.test(userAgent)
							? 'Linux'
							: 'unknown system';
	return `${browser} on ${os}`;
}

/** Starts a session. Returns the token to put in the cookie. */
export async function createSession(
	userAgent: string | null
): Promise<{ token: string; session: Session }> {
	const token = randomBytes(32).toString('base64url');
	const now = new Date();
	const session: Session = {
		id: hashToken(token),
		createdAt: now.toISOString(),
		lastSeenAt: now.toISOString(),
		expiresAt: new Date(now.getTime() + SESSION_MS).toISOString(),
		device: describeDevice(userAgent)
	};
	await store.update(sessionsPath(), initial, (file) => {
		file.sessions = file.sessions.filter((s) => isLive(s, now.getTime()));
		file.sessions.push(session);
	});
	return { token, session };
}

/**
 * Checks a cookie token. Renews the session (another 90 days) if it was last
 * renewed more than a day ago; `renewed` then says the cookie should be re-sent.
 */
export async function validateSession(
	token: string | undefined
): Promise<{ session: Session; renewed: boolean } | null> {
	if (!token || token.length > 100) return null;
	const id = hashToken(token);
	const now = Date.now();
	const sessions = await readSessions();
	const session = sessions.find((s) => s.id === id);
	if (!session) return null;
	if (now - Date.parse(session.lastSeenAt) < RENEW_AFTER_MS) return { session, renewed: false };

	const { result } = await store.update(sessionsPath(), initial, (file) => {
		file.sessions = file.sessions.filter((s) => isLive(s, now));
		const current = file.sessions.find((s) => s.id === id);
		if (!current) return null;
		current.lastSeenAt = new Date(now).toISOString();
		current.expiresAt = new Date(now + SESSION_MS).toISOString();
		return { ...current };
	});
	return result ? { session: result, renewed: true } : null;
}

export async function endSession(token: string | undefined): Promise<void> {
	if (!token) return;
	const id = hashToken(token);
	await store.update(sessionsPath(), initial, (file) => {
		file.sessions = file.sessions.filter((s) => s.id !== id);
	});
}

/** Ends every session, or every session except `keepId`. */
export async function endAllSessions(keepId?: string): Promise<void> {
	await store.update(sessionsPath(), initial, (file) => {
		file.sessions = keepId ? file.sessions.filter((s) => s.id === keepId) : [];
	});
}

export function cookieOptions(secure: boolean) {
	return {
		path: '/',
		httpOnly: true,
		secure,
		sameSite: 'lax' as const,
		maxAge: SESSION_DAYS * 24 * 60 * 60
	};
}
