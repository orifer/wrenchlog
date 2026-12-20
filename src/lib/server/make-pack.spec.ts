import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { makePack, packId } from './make-pack';
import { applyImport, defaultChoices, planImport, readPack, type Pack } from './packs';

// Made-up data only. Every private thing carries a sentinel to search for:
// SECRET in text, and numbers and dates that appear nowhere else.
const T = '2027-01-01T00:00:00.000Z';
const FINGERPRINT = 'a'.repeat(64);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const PRIVATE_NUMBERS = [
	'54321',
	'2011-11-11',
	'76543',
	'65432',
	'98765',
	'87654',
	'2099-01-01',
	'123456'
];

function vehicle(): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v1',
			type: 'motorcycle',
			name: 'SECRET-name',
			make: 'Example',
			model: 'Roadster 900',
			licensePlate: 'SECRET-PLATE',
			vin: 'SECRET-VIN',
			expectedKmPerYear: 98765,
			maintenanceBudget: 87654,
			laidUpUntil: '2099-01-01',
			notes: 'SECRET-vehicle-note',
			history: [{ id: 'e1', text: 'SECRET-event' }],
			createdAt: T,
			updatedAt: T
		},
		odometer: [{ id: 'r1', date: '2027-02-01', km: 123456, note: 'SECRET-odometer' }],
		groups: [
			{ id: 'g-local', name: 'Engine', order: 0 },
			{ id: 'g-unused', name: 'SECRET-empty-group', order: 1 }
		],
		tasks: [
			{
				id: 't-oil',
				groupId: 'g-local',
				name: 'Oil and filter',
				intervalKm: 5000,
				intervalMonths: 12,
				baseline: { km: 54321, date: '2011-11-11' },
				order: 0,
				packRef: { packId: 'first-pack', itemId: 'engine-oil', importedHash: 'x:y' }
			},
			{ id: 't-belt', groupId: null, name: 'Drive belt', intervalKm: 750, order: 1 },
			{
				id: 't-off',
				groupId: 'g-unused',
				name: 'SECRET-paused',
				intervalKm: 1,
				active: false,
				order: 2
			}
		],
		services: [{ id: 's1', date: '2027-02-01', title: 'SECRET-service', taskIds: ['t-oil'] }],
		costs: [
			{
				id: 'c1',
				title: 'SECRET-cost',
				category: 'Insurance',
				amount: 1,
				date: '2027-01-01',
				remindDays: 7
			}
		],
		parts: [
			{
				id: 'p1',
				name: 'Oil filter',
				partNumbers: ['XF-1'],
				quantity: '1',
				price: 76543,
				links: ['https://shop.example/f'],
				taskIds: ['t-oil', 't-off']
			}
		],
		tools: [{ id: 'k1', name: 'Filter wrench', owned: true, price: 65432, taskIds: ['t-oil'] }],
		tyres: [
			{
				id: 'y1',
				position: 'Rear',
				notes: 'SECRET-tyre',
				tread: [{ id: 'd1', date: '2027-01-02', mm: 4, note: 'SECRET-tread' }]
			}
		],
		batteries: [{ id: 'b1', kind: 'lithium-12', notes: 'SECRET-battery', readings: [] }],
		sections: [{ id: 'sec', name: 'Engine', order: 0 }],
		documents: [
			{
				id: 'doc',
				title: 'Service manual',
				fileName: 'SECRET-file.pdf',
				pageCount: 40,
				fingerprint: FINGERPRINT,
				createdAt: T
			}
		],
		images: [{ id: 'img', mediaType: 'image/png', bytes: PNG.length, createdAt: T }],
		blocks: [
			{
				id: 'b-cap',
				sectionId: 'sec',
				order: 0,
				type: 'value',
				title: 'Oil capacity',
				unit: 'L',
				values: [{ value: '3.5' }],
				taskIds: ['t-oil'],
				pinned: true,
				source: { documentId: 'doc', page: 12 },
				packRef: { packId: 'first-pack', itemId: 'oil-cap', importedHash: 'x:y' },
				createdAt: T,
				updatedAt: T
			},
			{
				id: 'b-steps',
				sectionId: 'sec',
				order: 1,
				type: 'steps',
				title: 'Oil change',
				steps: [
					{ text: 'Fill with {{value:b-cap}}.', imageIds: ['img'] },
					{ text: 'Torque to {{value:gone}}.' }
				],
				toolIds: ['k1'],
				partIds: ['p1'],
				taskIds: ['t-oil', 't-off'],
				createdAt: T,
				updatedAt: T
			},
			{
				id: 'b-list',
				sectionId: null,
				order: 2,
				type: 'checklist',
				title: 'Before a trip',
				items: [{ text: 'Tyres', done: true }],
				createdAt: T,
				updatedAt: T
			},
			{
				id: 'b-pic',
				sectionId: 'sec',
				order: 3,
				type: 'image',
				imageId: 'img',
				caption: 'Drain plug',
				createdAt: T,
				updatedAt: T
			},
			{
				id: 'b-page',
				sectionId: 'sec',
				order: 4,
				type: 'manualPage',
				documentId: 'doc',
				page: 13,
				createdAt: T,
				updatedAt: T
			}
		]
	});
}

const empty = () =>
	vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: { id: 'v2', type: 'motorcycle', name: 'Another', createdAt: T, updatedAt: T }
	});

describe('making a pack', () => {
	it('leaves out everything about this vehicle', async () => {
		const text = JSON.stringify(await makePack(vehicle(), { name: 'Example Roadster 900' }));
		expect(text).not.toContain('SECRET');
		for (const n of PRIVATE_NUMBERS) expect(text).not.toContain(n);
		expect(text).not.toContain('"done"');
		expect(text).not.toContain('"pinned"');
		expect(text).not.toContain('"price"');
	});

	it('reads back as a pack, keeping the ids of a pack it came from', async () => {
		const pack = readPack(
			JSON.stringify(await makePack(vehicle(), { name: 'Example Roadster 900' }))
		);
		expect(pack.id).toBe('example-roadster-900');
		expect(pack.tasks.map((t) => [t.id, t.groupId])).toEqual([
			['engine-oil', 'g-local'],
			['t-belt', null]
		]);
		expect(pack.groups.map((g) => g.name)).toEqual(['Engine']);
		expect(pack.documents).toEqual([
			{ id: 'doc', title: 'Service manual', fingerprint: FINGERPRINT, pageLabels: [] }
		]);
		// Without pictures, the picture block and the step's picture go.
		expect(pack.blocks.map((b) => b.id)).toEqual(['oil-cap', 'b-steps', 'b-list', 'b-page']);
		const steps = pack.blocks.find((b) => b.type === 'steps');
		expect(steps?.type === 'steps' && steps.steps.map((s) => [s.text, s.imageIds])).toEqual([
			['Fill with {{value:oil-cap}}.', []],
			['Torque to (value not in this pack).', []]
		]);
		expect(steps?.taskIds).toEqual(['engine-oil']);
		expect(pack.parts[0].taskIds).toEqual(['engine-oil']);
		expect(pack.tools[0].owned).toBe(false);
		expect(pack.images).toEqual([]);
	});

	it('puts the pictures in when asked', async () => {
		const made = await makePack(vehicle(), {
			name: 'Example Roadster 900',
			pictures: true,
			readImage: (id) => Promise.resolve(id === 'img' ? PNG : undefined)
		});
		const pack = readPack(JSON.stringify(made));
		expect(pack.images.map((i) => i.id)).toEqual(['img']);
		expect(pack.blocks.map((b) => b.id)).toContain('b-pic');
	});

	it('imports into another vehicle as new tasks, notes, parts and tools', async () => {
		const pack: Pack = readPack(
			JSON.stringify(await makePack(vehicle(), { name: 'Example Roadster 900' }))
		);
		const file = empty();
		const plan = planImport(file, pack, new Map());
		expect(plan.tasks.every((t) => t.status === 'new')).toBe(true);
		const choices = defaultChoices(plan);
		for (const p of plan.parts) choices.take.add(`part:${p.itemId}`);
		for (const t of plan.tools) choices.take.add(`tool:${t.itemId}`);
		await applyImport(file, pack, new Map(), choices, () =>
			Promise.reject(new Error('no pictures'))
		);
		expect(file.tasks.map((t) => [t.name, t.baseline])).toEqual([
			['Oil and filter', {}],
			['Drive belt', {}]
		]);
		expect(file.blocks.length).toBeGreaterThan(0);
		expect(file.parts.map((p) => [p.name, p.price])).toEqual([['Oil filter', undefined]]);
		expect(file.tools.map((t) => [t.name, t.owned])).toEqual([['Filter wrench', false]]);
	});

	it('makes a pack id from the name', () => {
		expect(packId('Example Roadster 900')).toBe('example-roadster-900');
		expect(packId('Ça va · 2027!')).toBe('ca-va-2027');
		expect(packId('***')).toBe('pack');
	});
});
