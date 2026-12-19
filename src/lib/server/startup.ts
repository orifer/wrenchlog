import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { getSettings } from './settings';
import { dataDir } from './storage/paths';
import { listVehicles } from './vehicles';
import { readSessions } from './auth/sessions';
import { clearImportFolders } from './transfer-stream';

/** Checks the data folder and converts every file to the current format. */
export async function prepareStorage(): Promise<void> {
	const dir = dataDir();
	try {
		await mkdir(dir, { recursive: true });
		const probe = join(dir, `.write-test-${process.pid}`);
		await writeFile(probe, 'ok');
		await rm(probe);
	} catch (error) {
		const uid = typeof process.getuid === 'function' ? process.getuid() : '?';
		const gid = typeof process.getgid === 'function' ? process.getgid() : '?';
		throw new Error(
			`Wrenchlog can't write to its data folder ${dir} (running as ${uid}:${gid}). ` +
				`Make the folder writable for that user, e.g. chown -R ${uid}:${gid} on the host folder.`,
			{ cause: error }
		);
	}

	await clearImportFolders();
	await getSettings();
	await readSessions();
	const { broken } = await listVehicles();
	for (const b of broken) console.error(`Wrenchlog: vehicle "${b.slug}" can't be read: ${b.error}`);
}
