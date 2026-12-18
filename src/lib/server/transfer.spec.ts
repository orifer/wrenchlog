import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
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
		services: [{ id: 's1', date: '2027-02-01', km: 1200, taskIds: ['t1', 'missing'] }]
	});
}

const text = (value: unknown) => JSON.stringify(value);

describe('export and import', () => {
	it('round-trips a vehicle as a new, active one', () => {
		const original = sample();
		const imported = readImport(text(exportVehicle(original, '2027.1.0')));
		expect(imported.vehicle.id).not.toBe('original-id');
		expect(imported.vehicle.status).toBe('active');
		expect(imported.vehicle.name).toBe('Test bike');
		expect(imported.vehicle.createdAt).toBe(original.vehicle.createdAt);
		expect(imported.tasks.map((t) => t.name)).toEqual(['Oil', 'Chain']);
		expect(imported.odometer).toEqual(original.odometer);
	});

	it('tidies references to groups and tasks that are not in the file', () => {
		const imported = readImport(text(exportVehicle(sample(), 'dev')));
		expect(imported.tasks.find((t) => t.id === 't2')?.groupId).toBeNull();
		expect(imported.services[0].taskIds).toEqual(['t1']);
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
			formatVersion: 1,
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
		const imported = readImport(text(old));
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
		const imported = readImport(text(exportVehicle(file, 'dev')));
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
