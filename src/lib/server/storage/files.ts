import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { access, copyFile, mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { z } from 'zod';

/** Thrown when a stored file can't be read or doesn't match its schema. */
export class StorageError extends Error {
	constructor(
		message: string,
		readonly file: string,
		options?: { cause?: unknown }
	) {
		super(message, options);
		this.name = 'StorageError';
	}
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
		throw new StorageError(`${path} is not valid JSON`, path, { cause: error });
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
			path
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
