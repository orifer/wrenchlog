import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleType } from '../schemas/vehicle';
import { defaultChoices, planImport, readPack } from './packs';
import { isStarter, STARTERS } from './starters';

const T = '2027-01-01T00:00:00.000Z';
const empty = (type: VehicleType) =>
	vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: { id: 'v', type, name: 'Test', createdAt: T, updatedAt: T }
	});

describe('starter schedules', () => {
	it.each(['motorcycle', 'car'] as const)('the %s starter is a pack of tasks, all new', (kind) => {
		const pack = readPack(STARTERS[kind]);
		// The id stays: importing a later version updates these tasks.
		expect(pack.id).toBe(`wrenchlog-starter-${kind}`);
		expect(pack.tasks.length).toBeGreaterThan(10);
		for (const t of pack.tasks) expect(t.intervalKm ?? t.intervalMonths).toBeGreaterThan(0);
		expect(pack.blocks).toEqual([]);

		const plan = planImport(empty(kind), pack, new Map());
		expect(plan.tasks.every((t) => t.status === 'new' && !t.localId)).toBe(true);
		expect([...defaultChoices(plan).taskMap.values()].every((v) => v === 'new')).toBe(true);
	});

	it('knows its starters', () => {
		expect(isStarter('car')).toBe(true);
		expect(isStarter('toString')).toBe(false);
		expect(isStarter('other')).toBe(false);
	});
});
