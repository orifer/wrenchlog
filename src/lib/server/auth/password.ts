import {
	randomBytes,
	scrypt as scryptCallback,
	timingSafeEqual,
	type ScryptOptions
} from 'node:crypto';

function scrypt(
	password: string,
	salt: Buffer,
	keylen: number,
	options: ScryptOptions
): Promise<Buffer> {
	return new Promise((resolve, reject) =>
		scryptCallback(password, salt, keylen, options, (error, key) =>
			error ? reject(error) : resolve(key)
		)
	);
}

// OWASP's minimum for scrypt: N = 2^17, r = 8, p = 1 (128 MiB per check).
const N = 2 ** 17;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
// scrypt needs 128 * N * r bytes; leave headroom.
const MAX_MEMORY = 128 * N * R * 2;

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 200;

export function passwordProblem(password: string): string | null {
	if (password.length < PASSWORD_MIN_LENGTH)
		return `Use at least ${PASSWORD_MIN_LENGTH} characters`;
	if (password.length > PASSWORD_MAX_LENGTH) return `Use at most ${PASSWORD_MAX_LENGTH} characters`;
	return null;
}

/** "scrypt$N$r$p$salt$hash" with base64 salt and hash. */
export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16);
	const key = await scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, {
		N,
		r: R,
		p: P,
		maxmem: MAX_MEMORY
	});
	return ['scrypt', N, R, P, salt.toString('base64'), key.toString('base64')].join('$');
}

/** True for a stored hash made with weaker settings than today's, to be redone at the next login. */
export function needsRehash(stored: string): boolean {
	const [kind, n, r, p] = stored.split('$');
	return kind !== 'scrypt' || Number(n) < N || Number(r) < R || Number(p) < P;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const parts = stored.split('$');
	if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
	const [n, r, p] = parts.slice(1, 4).map(Number);
	if (![n, r, p].every((v) => Number.isInteger(v) && v > 0)) return false;
	const salt = Buffer.from(parts[4], 'base64');
	const expected = Buffer.from(parts[5], 'base64');
	if (password.length > PASSWORD_MAX_LENGTH) return false;
	const key = await scrypt(password.normalize('NFKC'), salt, expected.length, {
		N: n,
		r,
		p,
		maxmem: 128 * n * r * 2
	});
	return key.length === expected.length && timingSafeEqual(key, expected);
}
