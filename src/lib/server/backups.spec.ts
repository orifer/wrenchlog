import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KEEP_DAYS, makeDailyCopy, pruneCopies, runDailyCopy } from './backups';

// Made-up files only.
let dir: string;
beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), 'wl-backups-'));
	process.env.DATA_DIR = dir;
	await writeFile(join(dir, 'settings.json'), '{"made":"up settings"}');
	await writeFile(join(dir, 'sessions.json'), '{"made":"up sessions"}');
	await writeFile(join(dir, 'push.json'), '{"made":"up keys"}');
	for (const slug of ['test-bike', 'test-car']) {
		await mkdir(join(dir, 'vehicles', slug, 'documents'), { recursive: true });
		await writeFile(join(dir, 'vehicles', slug, 'vehicle.json'), `{"slug":"${slug}"}`);
		await writeFile(join(dir, 'vehicles', slug, 'documents', 'd1.pdf'), '%PDF made-up');
	}
});
afterEach(async () => {
	await rm(dir, { recursive: true, force: true });
	delete process.env.DATA_DIR;
	vi.restoreAllMocks();
});

const backups = () => join(dir, 'backups');

describe('daily copies', () => {
	it('copies the settings and each vehicle file, laid out as in the data folder', async () => {
		expect(await makeDailyCopy('2027-03-14')).toBe(true);
		const day = join(backups(), '2027-03-14');
		expect((await readdir(day)).sort()).toEqual(['settings.json', 'vehicles']);
		expect((await readdir(join(day, 'vehicles'))).sort()).toEqual(['test-bike', 'test-car']);
		expect(await readdir(join(day, 'vehicles', 'test-bike'))).toEqual(['vehicle.json']);
		expect(await readFile(join(day, 'vehicles', 'test-car', 'vehicle.json'), 'utf8')).toBe(
			'{"slug":"test-car"}'
		);
	});

	it('makes one copy a day, and keeps it as it was that day', async () => {
		await makeDailyCopy('2027-03-14');
		await writeFile(join(dir, 'vehicles', 'test-bike', 'vehicle.json'), '{"changed":true}');
		expect(await makeDailyCopy('2027-03-14')).toBe(false);
		const kept = join(backups(), '2027-03-14', 'vehicles', 'test-bike', 'vehicle.json');
		expect(await readFile(kept, 'utf8')).toBe('{"slug":"test-bike"}');
	});

	it(`keeps ${KEEP_DAYS} days, a deleted vehicle's copies too, and leaves other folders alone`, async () => {
		for (let day = 1; day <= 20; day++)
			await makeDailyCopy(`2027-03-${String(day).padStart(2, '0')}`);
		await rm(join(dir, 'vehicles', 'test-car'), { recursive: true });
		await mkdir(join(backups(), 'my own copy'));
		await mkdir(join(backups(), '2027-03-02.partial'));
		await pruneCopies('2027-03-20');
		const left = (await readdir(backups())).sort();
		expect(left).toHaveLength(KEEP_DAYS + 1);
		expect(left[0]).toBe('2027-03-07');
		expect(left).toContain('my own copy');
		expect(await readdir(join(backups(), '2027-03-07', 'vehicles'))).toContain('test-car');
	});

	it('logs a failure instead of stopping the app', async () => {
		const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
		await writeFile(backups(), 'a file where the folder should be');
		await expect(runDailyCopy('2027-03-14')).resolves.toBeUndefined();
		expect(logged).toHaveBeenCalledWith(
			'Wrenchlog: the daily copy of the data files failed:',
			expect.anything()
		);
	});

	it('starts over a copy that was cut short', async () => {
		const partial = join(backups(), '2027-03-14.partial');
		await mkdir(partial, { recursive: true });
		await writeFile(join(partial, 'half.json'), '{');
		await runDailyCopy('2027-03-14');
		expect((await readdir(backups())).sort()).toEqual(['2027-03-14']);
		expect(await readdir(join(backups(), '2027-03-14'))).not.toContain('half.json');
	});
});
