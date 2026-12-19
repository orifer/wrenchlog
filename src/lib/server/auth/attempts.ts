import type { RequestEvent } from '@sveltejs/kit';
import { clientAddress } from './client';
import {
	attemptsFrom,
	beginAttempt,
	describeWait,
	oneAtATime,
	recordSuccess,
	sleep,
	waitFor
} from './rate-limit';

export type CheckResult = { ok: true } | { ok: false; status: 400 | 429; error: string };

let appLimitLoggedAt = 0;

/**
 * Checks a password or setup code under the login limits, and leaves a line
 * in the container log for every wrong one and every lock-out, with the
 * visitor's address.
 */
export async function limitedCheck(
	event: RequestEvent,
	what: string,
	check: () => boolean | Promise<boolean>,
	wrong: string
): Promise<CheckResult> {
	const address = clientAddress(event);
	const attempt = beginAttempt(address);
	if (!attempt.allowed) {
		if (attempt.scope === 'app') {
			if (Date.now() - appLimitLoggedAt > 60_000) {
				appLimitLoggedAt = Date.now();
				console.warn(
					`Wrenchlog: too many ${what} attempts on the whole app; refusing them for a minute (latest from ${address}).`
				);
			}
			return {
				ok: false,
				status: 429,
				error: 'Too many attempts on this app right now. Try again in a minute.'
			};
		}
		return {
			ok: false,
			status: 429,
			error: `Too many attempts. Try again in ${describeWait(attempt.wait)}.`
		};
	}
	await sleep(attempt.delay);
	if (await oneAtATime(async () => check())) {
		recordSuccess(address);
		return { ok: true };
	}
	const count = attemptsFrom(address);
	console.warn(`Wrenchlog: wrong ${what} from ${address} (${count} in a row).`);
	const wait = waitFor(address);
	if (wait > 0) {
		console.warn(`Wrenchlog: ${address} must wait ${describeWait(wait)} before trying again.`);
	}
	return { ok: false, status: 400, error: wrong };
}
