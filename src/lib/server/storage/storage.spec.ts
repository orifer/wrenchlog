import { mkdtemp, readdir, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { conversions } from './conversions';
import { describeRefusal, RefusedSaveError, StorageError, withLock } from './files';
import { isSlug, slugify, vehicleDir } from './paths';
import { JsonStore } from './store';

let dir: string;

beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), 'wl-storage-'));
	process.env.DATA_DIR = dir;
});

afterEach(async () => {
	await rm(dir, { recursive: true, force: true });
	delete process.env.DATA_DIR;
	delete conversions.settings[0];
});

const counterSchema = z.object({ schemaVersion: z.literal(1), count: z.number().int() });
const counter = new JsonStore('settings', counterSchema, 1);

describe('JsonStore', () => {
	it('writes atomically and leaves no temporary files', async () => {
		const path = join(dir, 'nested', 'counter.json');
		await counter.write(path, { schemaVersion: 1, count: 3 });
		expect(await counter.read(path)).toEqual({ schemaVersion: 1, count: 3 });
		expect(await readdir(join(dir, 'nested'))).toEqual(['counter.json']);
	});

	it('returns undefined for a missing file', async () => {
		expect(await counter.read(join(dir, 'missing.json'))).toBeUndefined();
	});

	it('refuses to write invalid data', async () => {
		const path = join(dir, 'counter.json');
		await expect(counter.write(path, { schemaVersion: 1, count: 1.5 })).rejects.toThrow(
			RefusedSaveError
		);
		expect(await counter.read(path)).toBeUndefined();
	});

	it('reports a broken file instead of guessing', async () => {
		const path = join(dir, 'broken.json');
		await writeFile(path, '{ not json');
		await expect(counter.read(path)).rejects.toThrow(/not valid JSON/);
		await writeFile(path, JSON.stringify({ schemaVersion: 1, count: 'x' }));
		await expect(counter.read(path)).rejects.toThrow(/count/);
	});

	it('refuses files from a newer version', async () => {
		const path = join(dir, 'future.json');
		await writeFile(path, JSON.stringify({ schemaVersion: 9, count: 1 }));
		await expect(counter.read(path)).rejects.toThrow(/newer version/);
	});

	it('serialises concurrent updates', async () => {
		const path = join(dir, 'counter.json');
		await Promise.all(
			Array.from({ length: 50 }, () =>
				counter.update(
					path,
					() => ({ schemaVersion: 1, count: 0 }),
					(v) => {
						v.count++;
					}
				)
			)
		);
		expect((await counter.read(path))?.count).toBe(50);
	});

	it('leaves the file untouched when a change fails', async () => {
		const path = join(dir, 'counter.json');
		await counter.write(path, { schemaVersion: 1, count: 1 });
		await expect(
			counter.update(
				path,
				() => ({ schemaVersion: 1, count: 0 }),
				(v) => {
					v.count = 99;
					throw new Error('nope');
				}
			)
		).rejects.toThrow('nope');
		expect((await counter.read(path))?.count).toBe(1);
	});

	it('converts old formats once, keeping a copy of the original', async () => {
		conversions.settings[0] = (data) => ({ count: Number(data.total) });
		const path = join(dir, 'old.json');
		await writeFile(path, JSON.stringify({ schemaVersion: 0, total: '7' }));
		expect(await counter.read(path)).toEqual({ schemaVersion: 1, count: 7 });
		expect(JSON.parse(await readFile(path, 'utf8'))).toEqual({ schemaVersion: 1, count: 7 });
		expect(JSON.parse(await readFile(`${path}.v0.bak`, 'utf8'))).toEqual({
			schemaVersion: 0,
			total: '7'
		});
	});
});

describe('withLock', () => {
	it('keeps working after a failed step', async () => {
		await expect(withLock('k', () => Promise.reject(new Error('x')))).rejects.toThrow('x');
		expect(await withLock('k', () => Promise.resolve('ok'))).toBe('ok');
	});
});

describe('paths', () => {
	it('makes safe folder names', () => {
		expect(slugify('My Motorcycle!')).toBe('my-motorcycle');
		expect(slugify('Peugeot 206 · Café')).toBe('peugeot-206-cafe');
		expect(slugify('***')).toBe('vehicle');
		expect(slugify('a'.repeat(100)).length).toBeLessThanOrEqual(48);
	});

	it('rejects anything that could leave the data folder', () => {
		for (const bad of ['..', '../x', 'a/b', 'A', '', '-a', 'a-', '.hidden', 'a\\b']) {
			expect(isSlug(bad)).toBe(false);
			expect(() => vehicleDir(bad)).toThrow();
		}
		expect(isSlug('my-motorcycle-2')).toBe(true);
	});
});

describe('vehicles', () => {
	it('creates unique folders, lists, updates and deletes', async () => {
		const {
			createVehicle,
			deleteVehicle,
			emptyVehicleFile,
			getVehicle,
			listVehicles,
			updateVehicle
		} = await import('../vehicles');
		const file = () =>
			emptyVehicleFile({
				type: 'motorcycle',
				name: 'Test bike',
				notes: '',
				history: [],
				status: 'active'
			});
		const a = await createVehicle(file());
		const b = await createVehicle(file());
		expect([a, b]).toEqual(['test-bike', 'test-bike-2']);

		await updateVehicle(a, (f) => {
			f.vehicle.name = 'Renamed';
		});
		expect((await getVehicle(a))?.vehicle.name).toBe('Renamed');
		expect(await getVehicle('../etc')).toBeUndefined();

		await mkdir(join(dir, 'vehicles', 'broken'));
		await writeFile(join(dir, 'vehicles', 'broken', 'vehicle.json'), '{');
		const listed = await listVehicles();
		expect(listed.vehicles.map((v) => v.slug)).toEqual([a, b]);
		expect(listed.broken.map((v) => v.slug)).toEqual(['broken']);

		await deleteVehicle(b);
		expect(await getVehicle(b)).toBeUndefined();
		await expect(updateVehicle('nope', () => {})).rejects.toThrow('Vehicle not found');
	});
});

describe('refused saves', () => {
	it('says in words what the format refused', () => {
		const issue = (extra: object) => ({ path: ['blocks', 3, 'columns', 0], message: '', ...extra });
		expect(
			describeRefusal(issue({ code: 'too_big', origin: 'string', maximum: 80 }) as never)
		).toBe(
			'That couldn’t be saved: a value in “columns” is too long (at most 80 characters). Nothing was changed.'
		);
		expect(
			describeRefusal({
				code: 'too_big',
				origin: 'number',
				maximum: 100_000,
				path: ['documents', 0, 'pageLabels', 0, 'start'],
				message: ''
			} as never)
		).toMatch(/“start” is too large \(at most 100,000\)/);
		expect(describeRefusal(undefined)).toMatch(/^That couldn’t be saved: a value isn’t allowed/);
	});
});

describe('files the app can rebuild', () => {
	it('moves a damaged one aside and goes on with an empty one', async () => {
		const path = join(dir, 'sessions.json');
		await writeFile(path, '{ not json');
		const store = new JsonStore('sessions', z.object({ schemaVersion: z.literal(1) }), 1, {
			rebuildIfDamaged: true
		});
		expect(await store.read(path)).toBeUndefined();
		const names = await readdir(dir);
		expect(names.some((n) => n.startsWith('sessions.json.damaged-'))).toBe(true);
		await store.write(path, { schemaVersion: 1 });
		expect(await store.read(path)).toEqual({ schemaVersion: 1 });
	});

	it('still refuses a damaged file the app needs', async () => {
		const path = join(dir, 'counter.json');
		await writeFile(path, '{ not json');
		await expect(counter.read(path)).rejects.toThrow(StorageError);
	});
});

describe('files the app can rebuild, continued', () => {
	it('keeps a file from a newer version instead of throwing it away', async () => {
		const path = join(dir, 'push.json');
		await writeFile(path, JSON.stringify({ schemaVersion: 99 }));
		const store = new JsonStore('push', z.object({ schemaVersion: z.literal(1) }), 1, {
			rebuildIfDamaged: true
		});
		await expect(store.read(path)).rejects.toThrow(StorageError);
		expect(await readdir(dir)).toEqual(['push.json']);
	});
});
