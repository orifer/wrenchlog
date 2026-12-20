import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { everythingEntries } from './everything';
import { updateSettings } from './settings';
import { attachmentPath } from './storage/paths';
import { A_ZIP, ImportError, readImport } from './transfer';
import { readImportStream } from './transfer-stream';
import { createVehicle, emptyVehicleFile, updateVehicle } from './vehicles';
import { zipStream } from './zip';
import { collect, readZip } from './zip.testing';

// Made-up example data only.
let dir: string;
beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), 'wl-everything-'));
	process.env.DATA_DIR = dir;
});
afterEach(async () => {
	await rm(dir, { recursive: true, force: true });
	delete process.env.DATA_DIR;
});

const receipt = new TextEncoder().encode('%PDF-1.4\nmade-up receipt\n%%EOF');
const vehicle = (name: string, status: 'active' | 'archived' = 'active') =>
	emptyVehicleFile({ type: 'motorcycle', name, status, notes: '', history: [] });
const text = (bytes: Uint8Array | undefined) => new TextDecoder().decode(bytes);

async function everything(): Promise<Uint8Array> {
	return collect(zipStream(everythingEntries('2027.1.0', '2027-03-14')));
}

describe('download everything', () => {
	it('has every vehicle, archived ones too, the settings without the password, and a readme', async () => {
		await updateSettings((s) => {
			s.passwordHash = 'scrypt$MADE-UP-HASH';
			s.currency = 'GBP';
		});
		const bike = await createVehicle(vehicle('Test bike'));
		await updateVehicle(bike, (file) => {
			file.services.push({
				id: 's1',
				date: '2027-01-02',
				dateEstimated: false,
				taskIds: [],
				title: 'Made-up service',
				notes: '',
				attachments: [
					{
						id: 'a1',
						name: 'receipt.pdf',
						mediaType: 'application/pdf',
						bytes: receipt.length,
						createdAt: '2027-01-02T10:00:00.000Z'
					}
				]
			});
		});
		await mkdir(join(dir, 'vehicles', bike, 'attachments'), { recursive: true });
		await writeFile(attachmentPath(bike, 'a1'), receipt);
		const car = await createVehicle(vehicle('Old car', 'archived'));
		// A folder whose vehicle file can't be read is named, not silently skipped.
		await mkdir(join(dir, 'vehicles', 'damaged'), { recursive: true });
		await writeFile(join(dir, 'vehicles', 'damaged', 'vehicle.json'), '{ not json');

		const files = readZip(await everything());
		expect([...files.keys()].sort()).toEqual(
			[
				'README.txt',
				'settings.json',
				`vehicles/${bike}.wrenchlog.json`,
				`vehicles/${car}.wrenchlog.json`
			].sort()
		);

		const settings = text(files.get('settings.json'));
		expect(settings).toContain('"currency": "GBP"');
		expect(settings).not.toContain('passwordHash');
		expect(settings).not.toContain('MADE-UP-HASH');
		for (const contents of files.values()) expect(text(contents)).not.toContain('MADE-UP-HASH');

		const readme = text(files.get('README.txt'));
		expect(readme).toContain(`vehicles/${car}.wrenchlog.json  Old car (archived)`);
		expect(readme).toContain('vehicles/damaged');
		expect(readme).toContain('Import a Wrenchlog file');

		// Each vehicle file imports, with its receipt.
		const { file, attachments } = readImport(text(files.get(`vehicles/${bike}.wrenchlog.json`)));
		expect(file.vehicle.name).toBe('Test bike');
		expect(attachments.map((a) => [a.id, text(a.bytes)])).toEqual([['a1', text(receipt)]]);
	});

	it('is refused by both importers with a message saying what to do', async () => {
		await createVehicle(vehicle('Test bike'));
		const zip = await everything();
		expect(() => readImport(text(zip))).toThrow(A_ZIP);
		const stream = new Response(new Uint8Array(zip)).body!;
		await expect(readImportStream(stream, join(dir, 'staging'))).rejects.toThrow(ImportError);
		await expect(
			readImportStream(new Response(new Uint8Array(zip)).body!, join(dir, 'staging'))
		).rejects.toThrow(A_ZIP);
	});
});
