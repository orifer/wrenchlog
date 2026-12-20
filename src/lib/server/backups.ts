/**
 * Daily copies of the data files: once a day the settings and every
 * vehicle.json are copied to backups/<date>/ in the data folder, laid out as
 * in the data folder itself, and copies older than 14 days are removed. A
 * slip (a deleted service, a vehicle deleted by mistake) can be undone by
 * copying a file back; see docs/install.md. Pictures, manuals and receipts
 * aren't copied: they don't change once stored, and the server's own backup
 * keeps them. Logins and push keys stay out.
 */

import { copyFile, mkdir, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { KEEP_DAYS } from '../backup-days';
import { addDays, today as todayIn } from '../domain/dates';
import { exists } from './storage/files';
import { backupsDir, isSlug, settingsPath, vehicleFilePath, vehiclesDir } from './storage/paths';

export { KEEP_DAYS };
const DATED = /^\d{4}-\d{2}-\d{2}$/;
const HOUR_MS = 60 * 60 * 1000;

/** Copies today's files, unless today's copy is already there. Returns whether it made one. */
export async function makeDailyCopy(today: string): Promise<boolean> {
	if (!DATED.test(today)) throw new Error(`Not a date: ${today}`);
	const target = join(backupsDir(), today);
	if (await exists(target)) return false;
	// Written under another name first, so a copy cut short is never taken for a whole one.
	const partial = `${target}.partial`;
	await rm(partial, { recursive: true, force: true });
	await mkdir(join(partial, 'vehicles'), { recursive: true });
	if (await exists(settingsPath())) await copyFile(settingsPath(), join(partial, 'settings.json'));
	let slugs: string[] = [];
	try {
		slugs = (await readdir(vehiclesDir(), { withFileTypes: true }))
			.filter((e) => e.isDirectory() && isSlug(e.name))
			.map((e) => e.name);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
	}
	for (const slug of slugs) {
		const from = vehicleFilePath(slug);
		if (!(await exists(from))) continue;
		await mkdir(join(partial, 'vehicles', slug), { recursive: true });
		await copyFile(from, join(partial, 'vehicles', slug, 'vehicle.json'));
	}
	await rename(partial, target);
	return true;
}

/**
 * Removes copies older than KEEP_DAYS days, and copies left unfinished.
 * Only folders named like a date are touched: anything else put in the
 * backups folder stays.
 */
export async function pruneCopies(today: string): Promise<string[]> {
	const oldest = addDays(today, -(KEEP_DAYS - 1));
	let names: string[];
	try {
		names = await readdir(backupsDir());
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
		throw error;
	}
	const removed: string[] = [];
	for (const name of names) {
		const date = name.endsWith('.partial') ? name.slice(0, -'.partial'.length) : name;
		if (!DATED.test(date)) continue;
		const unfinished = name !== date && date !== today;
		if (date < oldest || unfinished) {
			await rm(join(backupsDir(), name), { recursive: true, force: true });
			removed.push(name);
		}
	}
	return removed;
}

let running = false;

/** Makes today's copy and tidies the old ones. Problems are logged, never thrown. */
export async function runDailyCopy(today = todayIn()): Promise<void> {
	if (running) return;
	running = true;
	try {
		if (await makeDailyCopy(today)) await pruneCopies(today);
	} catch (error) {
		console.error('Wrenchlog: the daily copy of the data files failed:', error);
	} finally {
		running = false;
	}
}

let timer: ReturnType<typeof setInterval> | undefined;

/** A minute after start, then every hour: a new day gets its copy within the hour. */
export function startDailyCopies(): void {
	if (timer) return;
	const run = () => void runDailyCopy();
	setTimeout(run, 60_000).unref();
	timer = setInterval(run, HOUR_MS);
	timer.unref();
}
