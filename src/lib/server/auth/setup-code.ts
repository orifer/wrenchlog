import { randomInt, timingSafeEqual } from 'node:crypto';

/**
 * The app's address is public, so whoever opens it first must not be able to
 * claim it. Until a password is set, a one-time code is printed to the
 * container log, and setting the password requires it.
 */

// No 0/O or 1/I/L, so it's easy to read from a log.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
let code: string | undefined;

/** A code set in SETUP_CODE (e.g. for automated tests), if it's valid. */
function presetCode(): string | undefined {
	const preset = process.env.SETUP_CODE?.toUpperCase().replace(/[^A-Z0-9]/g, '');
	return preset && preset.length === 8 && [...preset].every((c) => ALPHABET.includes(c))
		? preset
		: undefined;
}

export function createSetupCode(): string {
	code =
		presetCode() ?? Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
	return code;
}

export function formatSetupCode(value: string): string {
	return `${value.slice(0, 4)}-${value.slice(4)}`;
}

export function hasSetupCode(): boolean {
	return code !== undefined;
}

export function checkSetupCode(input: string): boolean {
	if (!code) return false;
	const normalised = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
	const a = Buffer.from(normalised);
	const b = Buffer.from(code);
	return a.length === b.length && timingSafeEqual(a, b);
}

export function clearSetupCode(): void {
	code = undefined;
}
