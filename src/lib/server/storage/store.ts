import { rename } from 'node:fs/promises';
import type { z } from 'zod';
import { convert, type conversions } from './conversions';
import {
	keepCopyBeforeConversion,
	parseOrThrow,
	readJsonRaw,
	RefusedSaveError,
	StorageError,
	withLock,
	writeJsonAtomic
} from './files';

interface Loaded<T> {
	value: T;
	/** The stored format version, when it was older than the current one. */
	convertedFrom?: number;
}

/**
 * One JSON file with a schema version. Reads convert older formats (keeping a
 * copy first) and validate; writes validate before touching the disk.
 */
export class JsonStore<S extends z.ZodType> {
	constructor(
		readonly kind: keyof typeof conversions,
		readonly schema: S,
		readonly version: number,
		/**
		 * For files the app can do without (logins, notification devices): a
		 * damaged one is moved aside, with a line in the log, and the app goes
		 * on with an empty one instead of failing.
		 */
		readonly options: { rebuildIfDamaged?: boolean } = {}
	) {}

	private async load(path: string): Promise<Loaded<z.output<S>> | undefined> {
		try {
			return await this.loadStrict(path);
		} catch (error) {
			// Only broken content: a file that can't be read, or comes from a newer version, stays.
			if (!this.options.rebuildIfDamaged || !(error instanceof StorageError) || !error.damaged)
				throw error;
			const aside = `${path}.damaged-${new Date().toISOString().replace(/[:.]/g, '-')}`;
			try {
				await rename(path, aside);
				console.error(
					`Wrenchlog: ${error.message}. Moved it to ${aside} and started a new, empty one.`
				);
			} catch (moveError) {
				console.error(
					`Wrenchlog: ${error.message}, and it couldn't be moved aside (${(moveError as Error).message}). Going on without it.`
				);
			}
			return undefined;
		}
	}

	private async loadStrict(path: string): Promise<Loaded<z.output<S>> | undefined> {
		const raw = await readJsonRaw(path);
		if (raw === undefined) return undefined;
		if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
			throw new StorageError(`${path} is not a JSON object`, path, { damaged: true });
		}
		let result: ReturnType<typeof convert>;
		try {
			result = convert(this.kind, raw as Record<string, unknown>, this.version);
		} catch (error) {
			throw new StorageError(`${path}: ${(error as Error).message}`, path, { cause: error });
		}
		return {
			value: parseOrThrow(this.schema, result.data, path),
			convertedFrom: result.converted ? (raw as { schemaVersion: number }).schemaVersion : undefined
		};
	}

	private async persist(path: string, value: unknown): Promise<z.output<S>> {
		let parsed: z.output<S>;
		try {
			parsed = parseOrThrow(this.schema, value, path);
		} catch (error) {
			throw error instanceof StorageError ? new RefusedSaveError(error) : error;
		}
		await writeJsonAtomic(path, parsed);
		return parsed;
	}

	async read(path: string): Promise<z.output<S> | undefined> {
		const loaded = await this.load(path);
		if (loaded?.convertedFrom === undefined) return loaded?.value;
		return withLock(path, async () => {
			const again = await this.load(path);
			if (!again) return undefined;
			if (again.convertedFrom !== undefined) {
				await keepCopyBeforeConversion(path, again.convertedFrom);
				return this.persist(path, again.value);
			}
			return again.value;
		});
	}

	async write(path: string, value: z.input<S>): Promise<z.output<S>> {
		return withLock(path, () => this.persist(path, value));
	}

	/**
	 * Read, change and write as one step. `change` mutates the value in place and
	 * may return a result; throwing leaves the file untouched.
	 */
	async update<R>(
		path: string,
		initial: () => z.output<S>,
		change: (value: z.output<S>) => R | Promise<R>
	): Promise<{ value: z.output<S>; result: R }> {
		return withLock(path, async () => {
			const loaded = await this.load(path);
			if (loaded?.convertedFrom !== undefined) {
				await keepCopyBeforeConversion(path, loaded.convertedFrom);
			}
			const value = loaded?.value ?? initial();
			const result = await change(value);
			return { value: await this.persist(path, value), result };
		});
	}
}
