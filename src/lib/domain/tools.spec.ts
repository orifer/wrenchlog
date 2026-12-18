import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { readForm } from '../server/form';
import { convert } from '../server/storage/conversions';
import { removeTask } from '../server/task-form';
import { readToolFields, toolValues } from '../server/tool-form';
import { search } from './notebook';
import { taskTools, toolLists } from './tools';

// Made-up example data only.
function file(): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v',
			type: 'motorcycle',
			name: 'Test bike',
			createdAt: '2027-01-01T00:00:00.000Z',
			updatedAt: '2027-01-01T00:00:00.000Z'
		},
		tasks: [
			{ id: 'chain', groupId: null, name: 'Chain – adjust', order: 0 },
			{ id: 'wheel', groupId: null, name: 'Rear wheel – remove', order: 1 }
		],
		tools: [
			{ id: 't1', name: 'Torque wrench', taskIds: ['chain', 'wheel'] },
			{ id: 't2', name: 'Rear paddock stand', owned: false, price: 71, taskIds: ['chain'] },
			{ id: 't3', name: 'Steering nut socket', owned: false, price: 28 },
			{ id: 't4', name: 'Bleeding kit', owned: false }
		]
	});
}

const form = (fields: Record<string, string | string[]>) => {
	const data = new FormData();
	for (const [k, v] of Object.entries(fields))
		for (const x of Array.isArray(v) ? v : [v]) data.append(k, x);
	return readForm(data);
};

describe('tool lists', () => {
	it('split the wishlist from the garage and add up what to buy', () => {
		const lists = toolLists(file());
		expect(lists.wishlist.map((t) => t.id)).toEqual(['t4', 't2', 't3']);
		expect(lists.owned.map((t) => t.id)).toEqual(['t1']);
		expect(lists.toBuy).toBe(99);
	});

	it('show a task’s tools, the ones to buy first', () => {
		expect(taskTools(file(), 'chain').map((t) => t.id)).toEqual(['t2', 't1']);
		expect(taskTools(file(), 'wheel').map((t) => t.id)).toEqual(['t1']);
	});

	it('lose a deleted task', () => {
		const f = file();
		removeTask(f, 'chain');
		expect(f.tools.find((t) => t.id === 't1')?.taskIds).toEqual(['wheel']);
	});

	it('are found by search', () => {
		expect(search(file(), 'stand').toolIds).toEqual(['t2']);
	});
});

describe('the tool form', () => {
	it('reads a wishlist tool', () => {
		const f = form({
			name: 'Rear paddock stand',
			owned: 'no',
			price: '71',
			links: 'https://shop.example/stand',
			tasks: ['chain']
		});
		expect(readToolFields(f)).toEqual({
			name: 'Rear paddock stand',
			owned: false,
			price: 71,
			links: ['https://shop.example/stand'],
			notes: '',
			taskIds: ['chain']
		});
	});

	it('takes a tool as owned unless it says otherwise, and needs a name', () => {
		expect(readToolFields(form({ name: 'Torque wrench' }))?.owned).toBe(true);
		const f = form({ name: '' });
		expect(readToolFields(f)).toBeUndefined();
		expect(f.errors.name).toBe('Enter the name');
	});

	it('fills the edit form', () => {
		expect(toolValues(file().tools[1])).toEqual({
			name: 'Rear paddock stand',
			owned: 'no',
			price: '71.00',
			links: '',
			notes: ''
		});
	});
});

describe('format 4 files', () => {
	it('get an empty list of tools', () => {
		const old = { schemaVersion: 4, vehicle: {}, parts: [] };
		expect(convert('vehicle', old, 5).data).toMatchObject({ schemaVersion: 5, tools: [] });
	});
});
