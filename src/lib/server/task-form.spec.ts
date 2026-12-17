import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema } from '../schemas/vehicle';
import { applyGroup, NEW_GROUP, removeTask, type TaskFields } from './task-form';

// Made-up example data only.
function file() {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v',
			type: 'car',
			name: 'Test car',
			createdAt: '2027-01-01T00:00:00.000Z',
			updatedAt: '2027-01-01T00:00:00.000Z'
		},
		groups: [{ id: 'g1', name: 'Engine', order: 0 }],
		tasks: [
			{ id: 'a', groupId: 'g1', name: 'Oil', order: 0 },
			{ id: 'b', groupId: null, name: 'Filter', order: 1 }
		],
		services: [
			{ id: 's1', date: '2027-02-01', taskIds: ['a', 'b'] },
			{ id: 's2', date: '2027-03-01', taskIds: ['a'], title: 'Big service' }
		]
	});
}

const fields = (group: string | null, newGroupName?: string): TaskFields => ({
	name: 'x',
	group,
	newGroupName,
	baseline: {},
	notes: '',
	active: true
});

describe('applyGroup', () => {
	it('keeps an existing group and ignores unknown ones', () => {
		const f = file();
		expect(applyGroup(f, fields('g1'))).toBe('g1');
		expect(applyGroup(f, fields('nope'))).toBeNull();
		expect(applyGroup(f, fields(null))).toBeNull();
	});

	it('creates a new group, or reuses one with the same name', () => {
		const f = file();
		const id = applyGroup(f, fields(NEW_GROUP, 'Brakes'));
		expect(f.groups.map((g) => [g.name, g.order])).toEqual([
			['Engine', 0],
			['Brakes', 1]
		]);
		expect(applyGroup(f, fields(NEW_GROUP, 'brakes'))).toBe(id);
		expect(f.groups).toHaveLength(2);
	});
});

describe('removeTask', () => {
	it('removes the task and keeps its name on records without a title', () => {
		const f = file();
		removeTask(f, 'a');
		expect(f.tasks.map((t) => t.id)).toEqual(['b']);
		expect(f.services).toMatchObject([
			{ id: 's1', taskIds: ['b'], title: 'Oil, Filter' },
			{ id: 's2', taskIds: [], title: 'Big service' }
		]);
	});
});
