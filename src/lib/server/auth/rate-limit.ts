/**
 * Slows down password guessing without letting anyone lock the owner out.
 *
 * - Per address: after 5 failures, that address waits 1 minute, doubling with
 *   every further failure, up to an hour. Failures are forgotten after a day
 *   without any.
 * - Overall: every failure from anywhere in the last hour adds a short delay to
 *   each attempt, so guessing from many addresses stays slow.
 */

const FREE_ATTEMPTS = 5;
const BASE_WAIT_MS = 60_000;
const MAX_WAIT_MS = 60 * 60_000;
const FORGET_AFTER_MS = 24 * 60 * 60_000;
const GLOBAL_WINDOW_MS = 60 * 60_000;
const GLOBAL_DELAY_PER_FAILURE_MS = 100;
const GLOBAL_MAX_DELAY_MS = 5_000;

interface Entry {
	failures: number;
	lastFailure: number;
	blockedUntil: number;
}

const byAddress = new Map<string, Entry>();
let recentFailures: number[] = [];

function prune(now: number) {
	for (const [key, entry] of byAddress) {
		if (now - entry.lastFailure > FORGET_AFTER_MS) byAddress.delete(key);
	}
	recentFailures = recentFailures.filter((t) => now - t < GLOBAL_WINDOW_MS);
}

/** Milliseconds this address must still wait, or 0. */
export function waitFor(address: string, now = Date.now()): number {
	prune(now);
	const entry = byAddress.get(address);
	return entry ? Math.max(0, entry.blockedUntil - now) : 0;
}

/** Extra delay applied to every attempt, from recent failures overall. */
export function globalDelay(now = Date.now()): number {
	prune(now);
	return Math.min(recentFailures.length * GLOBAL_DELAY_PER_FAILURE_MS, GLOBAL_MAX_DELAY_MS);
}

export function recordFailure(address: string, now = Date.now()): void {
	prune(now);
	const entry = byAddress.get(address) ?? { failures: 0, lastFailure: now, blockedUntil: 0 };
	entry.failures++;
	entry.lastFailure = now;
	if (entry.failures >= FREE_ATTEMPTS) {
		const wait = Math.min(BASE_WAIT_MS * 2 ** (entry.failures - FREE_ATTEMPTS), MAX_WAIT_MS);
		entry.blockedUntil = now + wait;
	}
	byAddress.set(address, entry);
	recentFailures.push(now);
}

export function recordSuccess(address: string): void {
	byAddress.delete(address);
}

/** For tests. */
export function resetRateLimits(): void {
	byAddress.clear();
	recentFailures = [];
}

export function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export function describeWait(ms: number): string {
	const minutes = Math.ceil(ms / 60_000);
	return minutes <= 1 ? 'a minute' : `${minutes} minutes`;
}
