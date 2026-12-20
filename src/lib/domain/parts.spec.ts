import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { readForm } from '../server/form';
import { knownTasks, partValues, readPartFields } from '../server/part-form';
import { convert } from '../server/storage/conversions';
import { removeTask } from '../server/task-form';
import { search } from './notebook';
import { partsByGroup, shopName, shoppingList, taskParts } from './parts';

// Made-up example data only.
function file(partial: Partial<Record<keyof VehicleFile, unknown>> = {}): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v',
			type: 'motorcycle',
			name: 'Test bike',
			createdAt: '2027-01-01T00:00:00.000Z',
			updatedAt: '2027-01-01T00:00:00.000Z'
		},
		groups: [
			{ id: 'brakes', name: 'Brakes', order: 1 },
			{ id: 'lube', name: 'Lubrication', order: 0 }
		],
		tasks: [
			{ id: 'pads', groupId: 'brakes', name: 'Brake pads – check', order: 0 },
			{ id: 'oil', groupId: 'lube', name: 'Engine oil – renew', order: 1 },
			{ id: 'filter', groupId: 'lube', name: 'Oil filter – renew', order: 2 },
			{ id: 'chain', groupId: null, name: 'Chain – adjust', order: 3 }
		],
		parts: [
			{
				id: 'p1',
				name: 'Oil filter',
				partNumbers: ['XF-204', 'XF204RC'],
				price: 12.5,
				taskIds: ['filter', 'oil']
			},
			{ id: 'p2', name: 'Engine oil 10W-40', quantity: '4 L', price: 36, taskIds: ['oil'] },
			{ id: 'p3', name: 'Brake pads', taskIds: ['pads'] },
			{ id: 'p4', name: 'Chain lube', taskIds: ['chain'] },
			{ id: 'p5', name: 'Shop rags' }
		],
		...partial
	});
}

const form = (fields: Record<string, string | string[]>) => {
	const data = new FormData();
	for (const [k, v] of Object.entries(fields))
		for (const x of Array.isArray(v) ? v : [v]) data.append(k, x);
	return readForm(data);
};

describe('parts by group', () => {
	it('puts each part under its first task’s group, in the schedule’s order', () => {
		const groups = partsByGroup(file());
		expect(groups.map((g) => [g.name, g.parts.map((p) => p.id)])).toEqual([
			['Lubrication', ['p2', 'p1']],
			['Brakes', ['p3']],
			['Other', ['p4']],
			['Not linked to a task', ['p5']]
		]);
	});

	it('leaves out empty groups', () => {
		expect(partsByGroup(file({ parts: [] }))).toEqual([]);
	});
});

describe('a task’s parts', () => {
	it('lists them with the total of the known prices', () => {
		const oil = taskParts(file(), 'oil');
		expect(oil.parts.map((p) => p.id)).toEqual(['p2', 'p1']);
		expect(oil.total).toBe(48.5);
		expect(oil.unpriced).toBe(0);
		expect(taskParts(file(), 'pads')).toMatchObject({ total: 0, unpriced: 1 });
	});

	it('loses a deleted task', () => {
		const f = file();
		removeTask(f, 'oil');
		expect(f.parts.find((p) => p.id === 'p1')?.taskIds).toEqual(['filter']);
	});
});

describe('search', () => {
	it('finds parts by name or part number, with or without dashes', () => {
		expect(search(file(), 'filter').partIds).toEqual(['p1']);
		expect(search(file(), 'xf204').partIds).toEqual(['p1']);
		expect(search(file(), 'xf204rc').partIds).toEqual(['p1']);
		expect(search(file(), 'w-40').partIds).toEqual(['p2']);
	});
});

describe('the part form', () => {
	it('reads part numbers, links and tasks', () => {
		const f = form({
			name: ' Oil filter ',
			partNumbers: 'XF204, XF204RC; XF204',
			links: 'https://shop.example/a\n\n  https://other.example/b  ',
			quantity: '1',
			price: '12,79',
			tasks: ['oil', 'oil', 'nope']
		});
		const fields = readPartFields(f);
		expect(f.errors).toEqual({});
		expect(fields).toMatchObject({
			name: 'Oil filter',
			partNumbers: ['XF204', 'XF204RC'],
			links: ['https://shop.example/a', 'https://other.example/b'],
			quantity: '1',
			price: 12.79,
			taskIds: ['oil', 'nope']
		});
		expect(knownTasks(file(), fields!).taskIds).toEqual(['oil']);
	});

	it('needs a name and web links', () => {
		const f = form({ name: '', links: 'shop.example/a' });
		expect(readPartFields(f)).toBeUndefined();
		expect(f.errors).toMatchObject({
			name: 'Enter the name',
			links: 'Use web addresses starting with https://, one per line'
		});
	});

	it('fills the edit form', () => {
		expect(partValues(file().parts[0])).toEqual({
			name: 'Oil filter',
			partNumbers: 'XF-204, XF204RC',
			links: '',
			quantity: '',
			price: '12.50',
			notes: ''
		});
	});
});

describe('shop names', () => {
	it('keep the host without www', () => {
		expect(shopName('https://www.shop.example/oil?x=1')).toBe('shop.example');
	});
});

describe('format 3 files', () => {
	it('get an empty list of parts', () => {
		const old = { schemaVersion: 3, vehicle: {}, costs: [] };
		expect(convert('vehicle', old, 4).data).toMatchObject({ schemaVersion: 4, parts: [] });
	});
});

describe('a shopping list', () => {
	// Made-up parts and tools.
	const file = {
		parts: [
			{
				id: 'f',
				name: 'Oil filter',
				partNumbers: [],
				price: 9.5,
				links: [],
				notes: '',
				taskIds: ['oil']
			},
			{
				id: 'o',
				name: 'Engine oil',
				partNumbers: [],
				quantity: '4 L',
				price: 38,
				links: [],
				notes: '',
				taskIds: ['oil']
			},
			{
				id: 'w',
				name: 'Crush washer',
				partNumbers: [],
				links: [],
				notes: '',
				taskIds: ['oil', 'coolant']
			},
			{
				id: 'c',
				name: 'Coolant',
				partNumbers: [],
				price: 14,
				links: [],
				notes: '',
				taskIds: ['coolant']
			}
		],
		tools: [
			{
				id: 'k',
				name: 'Filter wrench',
				owned: false,
				price: 12,
				links: [],
				notes: '',
				taskIds: ['oil']
			},
			{
				id: 't',
				name: 'Torque wrench',
				owned: true,
				price: 90,
				links: [],
				notes: '',
				taskIds: ['oil']
			},
			{ id: 'z', name: 'Funnel', owned: false, links: [], notes: '', taskIds: ['coolant'] }
		]
	};

	it('lists the parts and wishlist tools of the jobs, a shared one once', () => {
		const list = shoppingList(file, ['oil', 'coolant']);
		expect(list.parts.map((p) => p.id)).toEqual(['c', 'w', 'o', 'f']);
		expect(list.tools.map((t) => t.id)).toEqual(['k', 'z']);
		expect(list.total).toBe(73.5);
		expect(list.unpriced).toBe(2);
	});

	it('leaves out tools you have and tasks not ticked', () => {
		const list = shoppingList(file, ['coolant']);
		expect(list.parts.map((p) => p.id)).toEqual(['c', 'w']);
		expect(list.tools.map((t) => t.id)).toEqual(['z']);
		expect(shoppingList(file, [])).toEqual({ parts: [], tools: [], total: 0, unpriced: 0 });
	});
});
