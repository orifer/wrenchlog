/**
 * Packs waiting in the import preview, kept in the vehicle's staging/ folder
 * between choosing the file and importing it. They're never exported, and
 * are removed on import, on cancel, or after a day.
 */

import { readdir, readFile, rm, stat } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { VehicleFile } from '../schemas/vehicle';
import { readImage } from './images';
import { imageSha, packImageIds } from './packs';
import { writeFileAtomic } from './storage/files';
import { stagingPath } from './storage/paths';
import { newId } from './vehicles';

const DAY = 24 * 60 * 60 * 1000;

export async function stagePack(slug: string, text: string): Promise<string> {
	const token = newId();
	const path = stagingPath(slug, token);
	await pruneStaging(dirname(path));
	await writeFileAtomic(path, text);
	return token;
}

export async function readStaged(slug: string, token: string): Promise<string | undefined> {
	try {
		return await readFile(stagingPath(slug, token), 'utf8');
	} catch {
		return undefined; // Gone (imported, cancelled, too old) or not a valid id.
	}
}

export async function unstage(slug: string, token: string): Promise<void> {
	try {
		await rm(stagingPath(slug, token), { force: true });
	} catch {
		// Not a valid id: nothing to remove.
	}
}

async function pruneStaging(dir: string): Promise<void> {
	let names: string[];
	try {
		names = await readdir(dir);
	} catch {
		return;
	}
	const now = Date.now();
	for (const name of names) {
		const path = `${dir}/${name}`;
		const info = await stat(path).catch(() => undefined);
		if (info && now - info.mtimeMs > DAY) await rm(path, { force: true });
	}
}

/** SHA-256 of the vehicle's pictures that came from this pack, to compare them. */
export async function packImageShas(
	slug: string,
	file: VehicleFile,
	packId: string
): Promise<Map<string, string>> {
	const shas = new Map<string, string>();
	for (const id of packImageIds(file, packId)) {
		const bytes = await readImage(slug, id);
		if (bytes) shas.set(id, imageSha(bytes));
	}
	return shas;
}
