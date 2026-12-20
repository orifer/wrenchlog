import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { access, copyFile, mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { z } from 'zod';
import { formatNumber } from '../../format.js';

/** Thrown when a stored file can't be read or doesn't match its schema. */
export class StorageError extends Error {
	constructor(
		message: string,
		readonly file: string,
		options?: { cause?: unknown; issue?: z.core.$ZodIssue; damaged?: boolean }
	) {
		super(message, options);
		this.name = 'StorageError';
		this.issue = options?.issue;
		this.damaged = options?.damaged ?? false;
	}

	/** The first schema problem, when the file didn't match its format. */
	readonly issue?: z.core.$ZodIssue;
	/** The file was read but its content is broken: not JSON, or not in its format. */
	readonly damaged: boolean;
}

/**
 * Thrown when a change would store a value its file's format doesn't allow.
 * Nothing was written. The message is meant for the person saving.
 */
export class RefusedSaveError extends StorageError {
	constructor(cause: StorageError) {
		super(describeRefusal(cause.issue), cause.file, { cause, issue: cause.issue });
		this.name = 'RefusedSaveError';
	}
}

/** "columns", "intervalKm" → "interval km". */
function fieldName(path: PropertyKey[]): string | undefined {
	const key = path.findLast((p): p is string => typeof p === 'string');
	return key?.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
}

/** A schema problem in words: "a value in “columns” is too long (at most 80 characters)". */
export function describeRefusal(issue: z.core.$ZodIssue | undefined): string {
	const name = issue ? fieldName(issue.path) : undefined;
	const what = name ? `a value in “${name}”` : 'a value';
	let problem = 'isn’t allowed';
	if (issue?.code === 'too_big') {
		const most = formatNumber(Number(issue.maximum), 0, 3);
		problem =
			issue.origin === 'string'
				? `is too long (at most ${most} characters)`
				: issue.origin === 'array' || issue.origin === 'set'
					? `has too many entries (at most ${most})`
					: `is too large (at most ${most})`;
	} else if (issue?.code === 'too_small') {
		const least = formatNumber(Number(issue.minimum), 0, 3);
		problem =
			issue.origin === 'string'
				? Number(issue.minimum) <= 1
					? 'is empty'
					: `is too short (at least ${least} characters)`
				: issue.origin === 'array' || issue.origin === 'set'
					? `has too few entries (at least ${least})`
					: `is too small (at least ${least})`;
	}
	return `That couldn’t be saved: ${what} ${problem}. Nothing was changed.`;
}

const locks = new Map<string, Promise<unknown>>();

/**
 * Runs `fn` with exclusive access to `key` within this process, so two
 * devices saving at once can't overwrite each other's changes.
 */
export async function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
	const previous = locks.get(key) ?? Promise.resolve();
	const run = previous.then(fn, fn);
	const settled = run.catch(() => undefined);
	locks.set(key, settled);
	try {
		return await run;
	} finally {
		if (locks.get(key) === settled) locks.delete(key);
	}
}

export async function exists(path: string): Promise<boolean> {
	try {
		await access(path, constants.F_OK);
		return true;
	} catch {
		return false;
	}
}

/** Reads and parses a JSON file. Returns undefined if it doesn't exist. */
export async function readJsonRaw(path: string): Promise<unknown> {
	let text: string;
	try {
		text = await readFile(path, 'utf8');
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw new StorageError(`Can't read ${path}`, path, { cause: error });
	}
	try {
		return JSON.parse(text) as unknown;
	} catch (error) {
		throw new StorageError(`${path} is not valid JSON`, path, { cause: error, damaged: true });
	}
}

export function parseOrThrow<S extends z.ZodType>(
	schema: S,
	value: unknown,
	path: string
): z.output<S> {
	const result = schema.safeParse(value);
	if (!result.success) {
		const issue = result.error.issues[0];
		const where = issue?.path.join('.') || '(root)';
		throw new StorageError(
			`${path} doesn't match the expected format at ${where}: ${issue?.message}`,
			path,
			{ issue, damaged: true }
		);
	}
	return result.data;
}

/**
 * Writes JSON safely: to a temporary file in the same folder, flushed to disk,
 * then renamed over the original. A crash mid-save leaves the old file intact.
 */
export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
	await writeFileAtomic(path, JSON.stringify(value, null, '\t') + '\n');
}

/** Writes any file the same safe way: temporary file, flush, rename. */
export async function writeFileAtomic(path: string, data: string | Uint8Array): Promise<void> {
	await mkdir(dirname(path), { recursive: true });
	const temp = join(dirname(path), `.${randomBytes(6).toString('hex')}.tmp`);
	const handle = await open(temp, 'wx', 0o644);
	try {
		await handle.writeFile(data);
		await handle.sync();
	} finally {
		await handle.close();
	}
	try {
		await rename(temp, path);
	} catch (error) {
		await rm(temp, { force: true });
		throw error;
	}
	// Flush the folder entry too, so the rename itself survives a power cut.
	try {
		const dir = await open(dirname(path), 'r');
		try {
			await dir.sync();
		} finally {
			await dir.close();
		}
	} catch {
		// Not supported on every filesystem; the data itself is already on disk.
	}
}

/** Keeps one copy of a file before it's converted to a newer format. */
export async function keepCopyBeforeConversion(path: string, fromVersion: number): Promise<void> {
	const copy = `${path}.v${fromVersion}.bak`;
	if (!(await exists(copy))) await copyFile(path, copy);
}
