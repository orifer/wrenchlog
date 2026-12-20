/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call -- the tests edit the example pack as plain JSON */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import type { Block } from '../schemas/notebook';
import {
	applyImport,
	defaultChoices,
	imageSha,
	nameLikeness,
	PackError,
	packImageIds,
	planImport,
	readPack,
	type Choices,
	type Pack
} from './packs';

// The made-up example from the docs.
const EXAMPLE = readFileSync('docs/examples/example.wrenchlog-pack.json', 'utf8');
const FINGERPRINT = '0f1e2d3c4b5a69788796a5b4c3d2e1f00f1e2d3c4b5a69788796a5b4c3d2e1f0';
const T = '2027-01-01T00:00:00.000Z';

function vehicle(withManual = true): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: { id: 'v', type: 'motorcycle', name: 'Test bike', createdAt: T, updatedAt: T },
		groups: [{ id: 'g-mine', name: 'engine', order: 0 }],
		tasks: [
			{
				id: 'my-oil',
				groupId: 'g-mine',
				name: 'Engine oil and filter',
				intervalKm: 6000,
				order: 0
			},
			{ id: 'my-chain', groupId: null, name: 'Chain', order: 1 }
		],
		documents: withManual
			? [
					{
						id: 'doc1',
						title: 'My manual',
						fileName: 'm.pdf',
						pageCount: 60,
						fingerprint: FINGERPRINT,
						createdAt: T
					}
				]
			: []
	});
}

/** Images stored by the import, like the app does: a new id per picture. */
function store(file: VehicleFile, shas: Map<string, string>) {
	let n = 0;
	return (image: Pack['images'][number]) => {
		const id = `img${++n}`;
		shas.set(id, imageSha(image.bytes));
		return Promise.resolve({
			id,
			mediaType: image.mediaType,
			bytes: image.bytes.length,
			createdAt: T
		});
	};
}

async function importAll(
	file: VehicleFile,
	pack: Pack,
	shas = new Map<string, string>(),
	choices?: Choices
) {
	const plan = planImport(file, pack, shas);
	return applyImport(file, pack, shas, choices ?? defaultChoices(plan), store(file, shas));
}

const byItem = (file: VehicleFile, itemId: string) =>
	file.blocks.find((b) => b.packRef?.itemId === itemId)!;

describe('reading packs', () => {
	it('reads the example', () => {
		const pack = readPack(EXAMPLE);
		expect(pack.id).toBe('example-roadster-basics');
		expect(pack.blocks.map((b) => b.type)).toEqual([
			'value',
			'value',
			'steps',
			'manualPage',
			'table',
			'image'
		]);
	});

	it('explains what is wrong', () => {
		const data = JSON.parse(EXAMPLE);
		const broken = (change: (d: typeof data) => void) => {
			const copy = structuredClone(data);
			change(copy);
			return () => readPack(JSON.stringify(copy));
		};
		expect(() => readPack('nope')).toThrow(PackError);
		expect(() => readPack(JSON.stringify({ format: 'wrenchlog-vehicle' }))).toThrow(/vehicle file/);
		expect(broken((d) => (d.formatVersion = 99))).toThrow(/newer version/);
		expect(broken((d) => (d.blocks[0].sectionId = 'nowhere'))).toThrow(/section “nowhere”/);
		expect(broken((d) => (d.blocks[2].steps[2].text = '{{value:gone}}'))).toThrow(
			/value block “gone”/
		);
		expect(broken((d) => void d.blocks.push(d.blocks[0]))).toThrow(/two blocks/);
		expect(broken((d) => (d.blocks[0].values = []))).toThrow(/Block “drain-plug-torque”/);
		expect(broken((d) => (d.images[0].data = btoa('<html>')))).toThrow(/isn't a JPEG/);
	});
});

describe('importing a pack', () => {
	it('adds everything new, links the task with the same name and keeps its interval', async () => {
		const file = vehicle();
		const pack = readPack(EXAMPLE);
		const plan = planImport(file, pack, new Map());
		expect(plan.blocks.every((b) => b.status === 'new')).toBe(true);
		expect(plan.tasks[0]).toMatchObject({ status: 'new', localId: 'my-oil' });
		expect(plan.documents[0]).toMatchObject({ localId: 'doc1', addLabels: true });

		const summary = await importAll(file, pack);
		expect(summary).toMatchObject({ added: 6, tasksLinked: 1, tasksAdded: 0 });
		const oil = file.tasks.find((t) => t.id === 'my-oil')!;
		expect(oil.intervalKm).toBe(6000);
		expect(oil.packRef?.itemId).toBe('engine-oil');
		// Section "Engine" is new; references point at the vehicle's own ids.
		const steps = byItem(file, 'oil-change') as Extract<Block, { type: 'steps' }>;
		expect(steps.taskIds).toEqual(['my-oil']);
		expect(steps.steps[2].text).toBe(
			`Fit a new washer and tighten the drain plug to {{value:${byItem(file, 'drain-plug-torque').id}}}.`
		);
		expect(byItem(file, 'oil-change-page')).toMatchObject({ documentId: 'doc1', page: 13 });
		expect(byItem(file, 'drain-plug-torque').source).toEqual({ documentId: 'doc1', page: 12 });
		expect(file.documents[0].pageLabels).toHaveLength(2);
		expect(file.images).toHaveLength(1);
		expect(file.sections.map((s) => s.name)).toEqual(['Engine', 'Wheels']);
	});

	it("adds parts and tools linked to the vehicle's tasks, and merges links into ones already here", async () => {
		const file = vehicle();
		file.tools.push({
			id: 'my-wrench',
			name: 'oil filter wrench',
			owned: true,
			links: [],
			notes: '',
			taskIds: ['my-chain']
		});
		const pack = readPack(EXAMPLE);
		const plan = planImport(file, pack, new Map());
		expect(plan.parts.map((p) => [p.name, p.status])).toEqual([
			['Oil filter', 'new'],
			['Engine oil 10W-40', 'new']
		]);
		expect(plan.tools[0]).toMatchObject({ status: 'same', localId: 'my-wrench' });

		// Leave the oil out.
		const choices = defaultChoices(plan);
		choices.take.delete('part:engine-oil-10w40');
		const summary = await importAll(file, pack, new Map(), choices);
		expect(summary).toMatchObject({ partsAdded: 1, toolsAdded: 0 });
		expect(file.parts).toHaveLength(1);
		expect(file.parts[0]).toMatchObject({
			name: 'Oil filter',
			partNumbers: ['EX-1234', 'EX-1234B'],
			price: 11.5,
			taskIds: ['my-oil']
		});
		expect(file.parts[0].id).not.toBe('oil-filter');
		// Your tool is kept as it is, with the pack's task added.
		expect(file.tools).toEqual([
			expect.objectContaining({ owned: true, taskIds: ['my-chain', 'my-oil'] })
		]);

		// Next time the filter is already here.
		expect(planImport(file, pack, new Map()).parts[0].status).toBe('same');
	});

	it('refuses parts and tools that refer to tasks outside the pack', () => {
		const data = JSON.parse(EXAMPLE);
		data.parts[0].taskIds = ['nowhere'];
		expect(() => readPack(JSON.stringify(data))).toThrow(
			/Part “oil-filter” refers to task “nowhere”/
		);
		const again = JSON.parse(EXAMPLE);
		again.tools.push(again.tools[0]);
		expect(() => readPack(JSON.stringify(again))).toThrow(/two tools/);
	});

	it('finds nothing to do the second time, even after moving and pinning things', async () => {
		const file = vehicle();
		const pack = readPack(EXAMPLE);
		const shas = new Map<string, string>();
		await importAll(file, pack, shas);
		const block = byItem(file, 'tyre-pressures');
		block.pinned = true;
		block.sectionId = null;
		block.taskIds = ['my-chain'];
		const plan = planImport(file, pack, shas);
		expect(plan.blocks.map((b) => b.status)).toEqual(Array(6).fill('same'));
		expect(plan.tasks[0].status).toBe('same');
		expect(packImageIds(file, pack.id)).toHaveLength(1);
	});

	it('updates what changed in the pack, and asks when it was also edited here', async () => {
		const file = vehicle();
		const shas = new Map<string, string>();
		await importAll(file, readPack(EXAMPLE), shas);

		// Edited here only: kept, nothing to do.
		const capacity = byItem(file, 'oil-capacity') as Extract<Block, { type: 'value' }>;
		capacity.values = [{ conditions: [], value: '3.4' }];

		// A newer pack changes the torque, the capacity and the task interval.
		const data = JSON.parse(EXAMPLE);
		data.blocks[0].values = [{ value: '32' }];
		data.blocks[1].values = [{ value: '3.6' }];
		data.tasks[0].intervalKm = 12000;
		const newer = readPack(JSON.stringify(data));
		const plan = planImport(file, newer, shas);
		const status = Object.fromEntries(plan.blocks.map((b) => [b.itemId, b.status]));
		expect(status).toMatchObject({
			'drain-plug-torque': 'update',
			'oil-capacity': 'conflict',
			'oil-change': 'same'
		});
		// The linked task kept its own interval, so the pack's new one is a conflict too.
		expect(plan.tasks[0].status).toBe('conflict');

		const choices = defaultChoices(plan);
		expect(choices.take.has('block:oil-capacity')).toBe(false); // Yours, unless you pick the pack's.
		const summary = await applyImport(file, newer, shas, choices, store(file, shas));
		expect(summary).toMatchObject({ added: 0, updated: 1, tasksUpdated: 0 });
		expect(
			(byItem(file, 'drain-plug-torque') as Extract<Block, { type: 'value' }>).values[0].value
		).toBe('32');
		expect(capacity.values[0].value).toBe('3.4');
		expect(file.tasks.find((t) => t.id === 'my-oil')!.intervalKm).toBe(6000);

		// Taking the pack's version on a conflict.
		const again = planImport(file, newer, shas);
		const take = defaultChoices(again);
		take.take.add('block:oil-capacity');
		take.take.add('task:engine-oil');
		await applyImport(file, newer, shas, take, store(file, shas));
		const updated = byItem(file, 'oil-capacity') as Extract<Block, { type: 'value' }>;
		expect(updated.values[0].value).toBe('3.6');
		expect(file.tasks.find((t) => t.id === 'my-oil')!.intervalKm).toBe(12000);
		expect(planImport(file, newer, shas).blocks.every((b) => b.status === 'same')).toBe(true);
	});

	it('writes the value into steps when its block is left out, and can add a new task instead', async () => {
		const file = vehicle();
		const pack = readPack(EXAMPLE);
		const plan = planImport(file, pack, new Map());
		const choices = defaultChoices(plan);
		choices.take.delete('block:drain-plug-torque');
		choices.taskMap.set('engine-oil', 'new');
		const summary = await importAll(file, pack, new Map(), choices);
		expect(summary).toMatchObject({ added: 5, tasksAdded: 1 });
		const steps = byItem(file, 'oil-change') as Extract<Block, { type: 'steps' }>;
		expect(steps.steps[2].text).toBe('Fit a new washer and tighten the drain plug to 30 Nm.');
		const added = file.tasks.find((t) => t.packRef?.itemId === 'engine-oil')!;
		expect(added.id).not.toBe('my-oil');
		expect(added.intervalKm).toBe(10000);
		// The pack's "Engine" group is the vehicle's "engine" one.
		expect(added.groupId).toBe('g-mine');
	});

	it("doesn't count what the import itself changed as your edits", async () => {
		// No PDF: sources are dropped. A value left out: written into the steps.
		const file = vehicle(false);
		const pack = readPack(EXAMPLE);
		const shas = new Map<string, string>();
		const choices = defaultChoices(planImport(file, pack, shas));
		choices.take.delete('block:drain-plug-torque');
		await importAll(file, pack, shas, choices);
		const again = planImport(file, pack, shas);
		expect(
			again.blocks
				.filter((b) => b.status !== 'new' && b.status !== 'unavailable')
				.map((b) => b.status)
		).toEqual(Array(4).fill('same'));

		// A newer pack: updates, not conflicts, since nothing was edited here.
		const data = JSON.parse(EXAMPLE);
		data.blocks[1].values = [{ value: '3.6' }];
		data.blocks[2].steps[0].text = 'Warm the engine for five minutes.';
		const plan = planImport(file, readPack(JSON.stringify(data)), shas);
		const status = Object.fromEntries(plan.blocks.map((b) => [b.itemId, b.status]));
		expect(status).toMatchObject({ 'oil-capacity': 'update', 'oil-change': 'update' });
	});

	it('leaves out manual pages when the PDF is not uploaded, and drops sources', async () => {
		const file = vehicle(false);
		const pack = readPack(EXAMPLE);
		const plan = planImport(file, pack, new Map());
		expect(plan.blocks.find((b) => b.itemId === 'oil-change-page')).toMatchObject({
			status: 'unavailable'
		});
		const summary = await importAll(file, pack);
		expect(summary.added).toBe(5);
		expect(byItem(file, 'drain-plug-torque').source).toBeUndefined();
	});
});

describe('tasks with alike names', () => {
	it('sees the same thing behind "renew" and "check", but not front against rear', () => {
		expect(nameLikeness('Engine oil and filter', 'Engine oil and filter – renew')).toBe(1);
		expect(nameLikeness('Spark plugs', 'Spark plug: replace')).toBe(1);
		expect(nameLikeness('Brake pads', 'Front brake pads')).toBeCloseTo(2 / 3);
		expect(nameLikeness('Front brake pads', 'Rear brake pads')).toBe(0);
		expect(nameLikeness('Brake fluid', 'Brake pads')).toBe(0);
		expect(nameLikeness('Coolant', 'Chain')).toBe(0);
	});

	/** A pack with these tasks, made from the example. */
	function packWith(names: string[]): Pack {
		const json = JSON.parse(EXAMPLE);
		json.tasks = names.map((name, i) => ({ id: `t${i}`, name, intervalMonths: 12 }));
		json.sections = [];
		json.blocks = [];
		json.parts = [];
		json.tools = [];
		json.images = [];
		return readPack(JSON.stringify(json));
	}

	function bikeWith(names: string[]): VehicleFile {
		return vehicleFileSchema.parse({
			schemaVersion: VEHICLE_SCHEMA_VERSION,
			vehicle: { id: 'v', type: 'motorcycle', name: 'Test bike', createdAt: T, updatedAt: T },
			tasks: names.map((name, i) => ({
				id: `mine${i}`,
				groupId: null,
				name,
				intervalKm: 5000,
				order: i
			}))
		});
	}

	it('suggests your task when the names mostly match, marked as a guess', () => {
		const file = bikeWith(['Engine oil and filter – renew', 'Brake fluid', 'Chain']);
		const plan = planImport(
			file,
			packWith(['Engine oil and filter', 'Brake pads', 'Chain']),
			new Map()
		);
		expect(plan.tasks.map((t) => [t.name, t.localId, t.guessed])).toEqual([
			['Engine oil and filter', 'mine0', true],
			['Brake pads', undefined, undefined],
			['Chain', 'mine2', undefined]
		]);
		expect(defaultChoices(plan).taskMap.get('t0')).toBe('mine0');
	});

	it('guesses nothing when two are equally close', () => {
		const file = bikeWith(['Brake pads']);
		const plan = planImport(file, packWith(['Front brake pads', 'Rear brake pads']), new Map());
		expect(plan.tasks.map((t) => t.localId)).toEqual([undefined, undefined]);

		const two = bikeWith(['Front brake pads – check', 'Front brake pads – renew']);
		const plan2 = planImport(two, packWith(['Front brake pads']), new Map());
		expect(plan2.tasks[0].localId).toBeUndefined();
	});

	it('leaves the same name to the exact match and keeps your interval when linking', async () => {
		const file = bikeWith(['Coolant', 'Coolant – renew']);
		const pack = packWith(['Coolant']);
		const plan = planImport(file, pack, new Map());
		expect(plan.tasks[0]).toMatchObject({ localId: 'mine0' });
		expect(plan.tasks[0].guessed).toBeUndefined();

		const guessed = bikeWith(['Coolant – renew']);
		await importAll(guessed, pack);
		expect(guessed.tasks).toHaveLength(1);
		expect(guessed.tasks[0]).toMatchObject({ intervalKm: 5000, packRef: { itemId: 't0' } });
	});
});
