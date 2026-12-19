/**
 * Slows down password guessing without letting anyone lock the owner out for
 * long.
 *
 * - An attempt is counted before the password is checked, so attempts sent
 *   at the same moment can't slip past the limit. A right password forgets
 *   the address's count.
 * - Per address: after 5 attempts that weren't right, that address waits
 *   1 minute, doubling with every further one, up to an hour. The count is
 *   forgotten after a day without any.
 * - The whole app: at most 20 checks a minute from all addresses together,
 *   and every recent wrong attempt adds a short delay, so guessing from many
 *   addresses stays slow.
 */

const FREE_ATTEMPTS = 5;
const BASE_WAIT_MS = 60_000;
const MAX_WAIT_MS = 60 * 60_000;
const FORGET_AFTER_MS = 24 * 60 * 60_000;
const APP_WINDOW_MS = 60_000;
export const APP_CHECKS_PER_MINUTE = 20;
const FAILURE_WINDOW_MS = 60 * 60_000;
const DELAY_PER_FAILURE_MS = 100;
const MAX_DELAY_MS = 5_000;

interface Entry {
	attempts: number;
	last: number;
	blockedUntil: number;
}

const byAddress = new Map<string, Entry>();
/** When each check from any address started, for the last minute. */
let recentChecks: number[] = [];
/** When each attempt that wasn't right happened, for the last hour. */
let recentFailures: number[] = [];

function prune(now: number) {
	for (const [key, entry] of byAddress) {
		if (now - entry.last > FORGET_AFTER_MS) byAddress.delete(key);
	}
	recentChecks = recentChecks.filter((t) => now - t < APP_WINDOW_MS);
	recentFailures = recentFailures.filter((t) => now - t < FAILURE_WINDOW_MS);
}

export type Attempt =
	{ allowed: true; delay: number } | { allowed: false; wait: number; scope: 'address' | 'app' };

/**
 * Asks to check one password from `address`. When allowed, the attempt is
 * already counted as a wrong one; call `recordSuccess` if it was right, and
 * wait `delay` milliseconds before checking.
 */
export function beginAttempt(address: string, now = Date.now()): Attempt {
	prune(now);
	const entry = byAddress.get(address);
	if (entry && entry.blockedUntil > now) {
		return { allowed: false, wait: entry.blockedUntil - now, scope: 'address' };
	}
	if (recentChecks.length >= APP_CHECKS_PER_MINUTE) {
		return {
			allowed: false,
			wait: Math.max(1000, recentChecks[0] + APP_WINDOW_MS - now),
			scope: 'app'
		};
	}
	const delay = Math.min(recentFailures.length * DELAY_PER_FAILURE_MS, MAX_DELAY_MS);
	const next = entry ?? { attempts: 0, last: now, blockedUntil: 0 };
	next.attempts++;
	next.last = now;
	if (next.attempts >= FREE_ATTEMPTS) {
		next.blockedUntil =
			now + Math.min(BASE_WAIT_MS * 2 ** (next.attempts - FREE_ATTEMPTS), MAX_WAIT_MS);
	}
	byAddress.set(address, next);
	recentChecks.push(now);
	recentFailures.push(now);
	return { allowed: true, delay };
}

/** Milliseconds this address must still wait, or 0. */
export function waitFor(address: string, now = Date.now()): number {
	prune(now);
	const entry = byAddress.get(address);
	return entry ? Math.max(0, entry.blockedUntil - now) : 0;
}

/** Attempts from this address that weren't right, still counted. */
export function attemptsFrom(address: string, now = Date.now()): number {
	prune(now);
	return byAddress.get(address)?.attempts ?? 0;
}

/** The password was right: the address starts afresh and the attempt isn't held against the app. */
export function recordSuccess(address: string): void {
	byAddress.delete(address);
	recentFailures.pop();
}

/** For tests. */
export function resetRateLimits(): void {
	byAddress.clear();
	recentChecks = [];
	recentFailures = [];
}

export function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export function describeWait(ms: number): string {
	const minutes = Math.ceil(ms / 60_000);
	return minutes <= 1 ? 'a minute' : `${minutes} minutes`;
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs password checks one at a time. Each check uses a lot of memory on
 * purpose, so a burst of attempts waits in line instead of exhausting the
 * container.
 */
export function oneAtATime<T>(fn: () => Promise<T>): Promise<T> {
	const run = queue.then(fn, fn);
	queue = run.catch(() => undefined);
	return run;
}
