import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { A_ZIP, NOT_JSON, notAWrenchlogFile } from '../transfer-messages';
import { EXPORT_FORMAT, exportVehicle, ImportError, readImport } from './transfer';

// Made-up example data only.
function sample(): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'original-id',
			type: 'motorcycle',
			name: 'Test bike',
			status: 'archived',
			createdAt: '2027-01-01T00:00:00.000Z',
			updatedAt: '2027-01-01T00:00:00.000Z'
		},
		odometer: [{ id: 'r1', date: '2027-02-01', km: 1200 }],
		groups: [{ id: 'g1', name: 'Engine', order: 0 }],
		tasks: [
			{ id: 't1', groupId: 'g1', name: 'Oil', intervalKm: 6000, order: 0 },
			{ id: 't2', groupId: 'gone', name: 'Chain', order: 1 }
		],
		services: [{ id: 's1', date: '2027-02-01', km: 1200, taskIds: ['t1', 'missing'] }],
		tools: [{ id: 'k1', name: 'Torque wrench', taskIds: ['missing', 't1'] }],
		tyres: [{ id: 'y1', position: 'Rear', dot: '2423', fittedKm: 900 }],
		batteries: [{ id: 'b1', readings: [{ id: 'br1', date: '2027-02-01', volts: 12.6 }] }],
		parts: [{ id: 'p1', name: 'Oil filter', partNumbers: ['XF204'], taskIds: ['t1', 'missing'] }]
	});
}

const text = (value: unknown) => JSON.stringify(value);

describe('export and import', () => {
	it('round-trips a vehicle as a new, active one', () => {
		const original = sample();
		const { file: imported } = readImport(text(exportVehicle(original, '2027.1.0')));
		expect(imported.vehicle.id).not.toBe('original-id');
		expect(imported.vehicle.status).toBe('active');
		expect(imported.vehicle.name).toBe('Test bike');
		expect(imported.vehicle.createdAt).toBe(original.vehicle.createdAt);
		expect(imported.tasks.map((t) => t.name)).toEqual(['Oil', 'Chain']);
		expect(imported.odometer).toEqual(original.odometer);
	});

	it('tidies references to groups and tasks that are not in the file', () => {
		const { file: imported } = readImport(text(exportVehicle(sample(), 'dev')));
		expect(imported.tasks.find((t) => t.id === 't2')?.groupId).toBeNull();
		expect(imported.services[0].taskIds).toEqual(['t1']);
		expect(imported.parts[0]).toMatchObject({ name: 'Oil filter', taskIds: ['t1'] });
		expect(imported.tools[0]).toMatchObject({ name: 'Torque wrench', taskIds: ['t1'] });
		expect(imported.tyres[0]).toMatchObject({ position: 'Rear', dot: '2423', fittedKm: 900 });
		expect(imported.batteries[0].readings[0].volts).toBe(12.6);
	});

	it('refuses files that are not Wrenchlog files', () => {
		expect(() => readImport('not json')).toThrow(/can't be read as JSON/);
		expect(() => readImport(text({ hello: 'world' }))).toThrow(/isn't a Wrenchlog vehicle file/);
		expect(() => readImport(text([]))).toThrow(ImportError);
	});

	it('refuses files from a newer version', () => {
		const wrapper = { ...exportVehicle(sample(), 'dev'), formatVersion: 99 };
		expect(() => readImport(text(wrapper))).toThrow(/newer version/);
		const inner = exportVehicle(sample(), 'dev') as unknown as {
			vehicle: { schemaVersion: number };
		};
		inner.vehicle.schemaVersion = VEHICLE_SCHEMA_VERSION + 1;
		expect(() => readImport(text(inner))).toThrow(/newer version/);
	});

	it('says where a file does not match the format', () => {
		const bad = exportVehicle(sample(), 'dev') as unknown as {
			vehicle: { odometer: { km: unknown }[] };
		};
		bad.vehicle.odometer[0].km = 'lots';
		expect(() => readImport(text(bad))).toThrow(/at odometer\.0\.km/);
	});

	it('refuses duplicate ids', () => {
		const dup = exportVehicle(sample(), 'dev');
		dup.vehicle.tasks[1].id = 't1';
		expect(() => readImport(text(dup))).toThrow(/tasks that share an id/);
	});

	it('marks the wrapper with its format', () => {
		expect(exportVehicle(sample(), 'dev')).toMatchObject({
			format: EXPORT_FORMAT,
			formatVersion: 4,
			appVersion: 'dev'
		});
	});
});

describe('notebook in Wrenchlog files', () => {
	const T = '2027-01-01T00:00:00.000Z';

	it('imports an export made before the notebook (format 1 vehicle)', () => {
		const old = {
			format: EXPORT_FORMAT,
			formatVersion: 1,
			exportedAt: T,
			appVersion: '2026.12.0',
			vehicle: {
				schemaVersion: 1,
				vehicle: { id: 'x', type: 'car', name: 'Old car', createdAt: T, updatedAt: T },
				tasks: [{ id: 't1', groupId: null, name: 'Oil', blockIds: [], order: 0 }]
			}
		};
		const { file: imported } = readImport(text(old));
		expect(imported.schemaVersion).toBe(VEHICLE_SCHEMA_VERSION);
		expect(imported.tasks[0]).not.toHaveProperty('blockIds');
		expect(imported.blocks).toEqual([]);
		expect(imported.sections).toEqual([]);
	});

	it('tidies notebook references and drops images it does not carry', () => {
		const file = sample();
		file.sections = [{ id: 'sec', name: 'Engine', order: 0 }];
		const base = { order: 0, tags: [], pinned: false, createdAt: T, updatedAt: T };
		file.blocks = [
			{
				...base,
				id: 'b1',
				sectionId: 'gone',
				title: '',
				taskIds: ['t1', 'missing'],
				type: 'note',
				text: 'Hi',
				source: { documentId: 'd', page: 3 }
			},
			{
				...base,
				id: 'b2',
				sectionId: 'sec',
				title: 'Fig',
				taskIds: [],
				type: 'image',
				imageId: 'i1',
				caption: ''
			}
		];
		const { file: imported } = readImport(text(exportVehicle(file, 'dev')));
		expect(imported.blocks.map((b) => b.id)).toEqual(['b1']);
		expect(imported.blocks[0]).toMatchObject({ sectionId: null, taskIds: ['t1'] });
		expect(imported.blocks[0].source).toBeUndefined();
	});

	it('refuses blocks that share an id', () => {
		const file = sample();
		const note = {
			id: 'b',
			sectionId: null,
			order: 0,
			title: '',
			tags: [],
			pinned: false,
			taskIds: [],
			type: 'note' as const,
			text: 'x',
			createdAt: T,
			updatedAt: T
		};
		file.blocks = [note, { ...note }];
		expect(() => readImport(text(exportVehicle(file, 'dev')))).toThrow(
			/notebook blocks that share an id/
		);
	});
});

describe('images in Wrenchlog files', () => {
	const T = '2027-01-01T00:00:00.000Z';
	const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

	function withImages() {
		const file = sample();
		const base = {
			sectionId: null,
			order: 0,
			title: '',
			tags: [],
			pinned: false,
			taskIds: [],
			createdAt: T,
			updatedAt: T
		};
		file.images = [
			{ id: 'i1', mediaType: 'image/png', bytes: png.length, createdAt: T },
			{ id: 'i2', mediaType: 'image/png', bytes: 5, createdAt: T }
		];
		file.blocks = [
			{ ...base, id: 'b1', type: 'image', imageId: 'i1', caption: 'Fuse box' },
			{ ...base, id: 'b2', type: 'image', imageId: 'i2', caption: 'Broken' }
		];
		return file;
	}

	it('carries pictures and brings them back', () => {
		const exported = exportVehicle(withImages(), 'dev', [{ id: 'i1', bytes: png }]);
		expect(exported.formatVersion).toBe(4);
		expect(exported.images).toEqual([{ id: 'i1', data: Buffer.from(png).toString('base64') }]);
		const { file, images } = readImport(text(exported));
		expect(images.map((i) => [i.id, [...(i.bytes ?? [])]])).toEqual([['i1', [...png]]]);
		// i2 had no file in the export: it and its block are left out.
		expect(file.images.map((i) => i.id)).toEqual(['i1']);
		expect(file.blocks.map((b) => b.id)).toEqual(['b1']);
	});

	it('drops files that are not pictures, or not listed', () => {
		const exported = exportVehicle(withImages(), 'dev', [
			{ id: 'i1', bytes: new TextEncoder().encode('<html>') },
			{ id: 'other', bytes: png }
		]);
		const { file, images } = readImport(text(exported));
		expect(images).toEqual([]);
		expect(file.blocks).toEqual([]);
	});
});

describe('documents in Wrenchlog files', () => {
	const T = '2027-01-01T00:00:00.000Z';
	const pdf = new TextEncoder().encode('%PDF-1.4\nmade-up\n%%EOF');

	function withDocuments() {
		const file = sample();
		const base = {
			sectionId: null,
			order: 0,
			title: '',
			tags: [],
			pinned: false,
			taskIds: [],
			createdAt: T,
			updatedAt: T
		};
		const doc = { fileName: 'm.pdf', pageCount: 3, pageLabels: [], createdAt: T };
		file.documents = [
			{ ...doc, id: 'd1', title: 'Manual', fingerprint: '0'.repeat(64) },
			{ ...doc, id: 'd2', title: 'Left out', fingerprint: '1'.repeat(64) }
		];
		file.blocks = [
			{ ...base, id: 'b1', type: 'manualPage', documentId: 'd1', page: 2 },
			{ ...base, id: 'b2', type: 'manualPage', documentId: 'd2', page: 1 },
			{ ...base, id: 'b3', type: 'note', text: 'x', source: { documentId: 'd1', page: 2 } },
			{ ...base, id: 'b4', type: 'note', text: 'y', source: { documentId: 'd2', page: 1 } }
		];
		return file;
	}

	it('carries PDFs; documents left out keep their manual page blocks', () => {
		const exported = exportVehicle(withDocuments(), 'dev', [], [{ id: 'd1', bytes: pdf }]);
		const { file, documents } = readImport(text(exported));
		expect(documents.map((d) => [d.id, [...(d.bytes ?? [])]])).toEqual([['d1', [...pdf]]]);
		expect(file.documents.map((d) => d.id)).toEqual(['d1']);
		// The fingerprint is worked out again from the file itself.
		expect(file.documents[0].fingerprint).toMatch(/^[0-9a-f]{64}$/);
		expect(file.documents[0].fingerprint).not.toBe('0'.repeat(64));
		expect(file.blocks.map((b) => b.id)).toEqual(['b1', 'b2', 'b3', 'b4']);
		expect(file.blocks.find((b) => b.id === 'b3')?.source).toEqual({ documentId: 'd1', page: 2 });
		expect(file.blocks.find((b) => b.id === 'b4')?.source).toBeUndefined();
	});

	it('drops files that are not PDFs', () => {
		const exported = exportVehicle(
			withDocuments(),
			'dev',
			[],
			[{ id: 'd1', bytes: new TextEncoder().encode('<html>') }]
		);
		const { file, documents } = readImport(text(exported));
		expect(documents).toEqual([]);
		expect(file.documents).toEqual([]);
	});
});

describe('receipts and photos on service records', () => {
	const T = '2027-01-01T00:00:00.000Z';
	const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 1, 2, 3]);
	const pdf = new TextEncoder().encode('%PDF-1.4\nmade-up invoice\n%%EOF');

	function withReceipts(): VehicleFile {
		const file = sample();
		file.services[0].attachments = [
			{ id: 'a1', name: 'invoice.pdf', mediaType: 'application/pdf', bytes: 1, createdAt: T },
			{ id: 'a2', name: 'bill.jpg', mediaType: 'image/jpeg', bytes: 1, createdAt: T },
			{ id: 'a3', name: 'odd.pdf', mediaType: 'application/pdf', bytes: 1, createdAt: T },
			{ id: 'a4', name: 'lost.pdf', mediaType: 'application/pdf', bytes: 1, createdAt: T }
		];
		return file;
	}

	it('carries them, checks what they are, and drops the ones that are missing or wrong', () => {
		const exported = exportVehicle(
			withReceipts(),
			'dev',
			[],
			[],
			[
				{ id: 'a1', bytes: pdf },
				// Says PDF but is a photo: the type comes from the bytes.
				{ id: 'a2', bytes: jpeg },
				{ id: 'a3', bytes: new TextEncoder().encode('<html>not a receipt') },
				{ id: 'unlisted', bytes: pdf }
			]
		);
		const { file, attachments } = readImport(text(exported));
		expect(attachments.map((a) => a.id)).toEqual(['a1', 'a2']);
		expect([...(attachments[0].bytes ?? [])]).toEqual([...pdf]);
		expect(file.services[0].attachments).toEqual([
			{
				id: 'a1',
				name: 'invoice.pdf',
				mediaType: 'application/pdf',
				bytes: pdf.length,
				createdAt: T
			},
			{ id: 'a2', name: 'bill.jpg', mediaType: 'image/jpeg', bytes: jpeg.length, createdAt: T }
		]);
	});

	it('refuses a file whose receipts share an id', () => {
		const file = withReceipts();
		file.services.push({ ...file.services[0], id: 's2' });
		expect(() => readImport(text(exportVehicle(file, 'dev')))).toThrow(/receipts and photos/);
	});

	it('reads older files, whose services have none', () => {
		const old = exportVehicle(sample(), 'dev') as unknown as {
			formatVersion: number;
			vehicle: Record<string, unknown> & { services: Record<string, unknown>[] };
		};
		old.formatVersion = 3;
		old.vehicle.schemaVersion = 6;
		for (const s of old.vehicle.services) delete s.attachments;
		const { file, attachments } = readImport(text(old));
		expect(file.services[0].attachments).toEqual([]);
		expect(attachments).toEqual([]);
	});
});

describe('a quick look before sending', () => {
	const bytes = (text: string) => new TextEncoder().encode(text);
	it('lets JSON through and names zips and other files', () => {
		expect(notAWrenchlogFile(bytes('{"format"'))).toBeUndefined();
		expect(notAWrenchlogFile(bytes('\uFEFF\n  {'))).toBeUndefined();
		expect(notAWrenchlogFile(bytes(''))).toBeUndefined();
		expect(notAWrenchlogFile(bytes('PK\u0003\u0004'))).toBe(A_ZIP);
		expect(notAWrenchlogFile(bytes('%PDF-1.4'))).toBe(NOT_JSON);
	});
});
