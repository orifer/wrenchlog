import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { kmEntryPath, kmProblem } from './km-check';

// Made-up example data only.
function file(partial: Partial<VehicleFile> = {}): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v1',
			type: 'motorcycle',
			name: 'Test bike',
			expectedKmPerYear: 5000,
			createdAt: '2026-01-01T00:00:00.000Z',
			updatedAt: '2026-01-01T00:00:00.000Z'
		},
		odometer: [
			{ id: 'r1', date: '2026-06-01', km: 40_000, source: 'manual' },
			{ id: 'r2', date: '2026-12-01', km: 41_250, source: 'manual' }
		],
		services: [
			{
				id: 's1',
				date: '2026-09-01',
				dateEstimated: false,
				taskIds: [],
				title: 'Oil',
				notes: '',
				km: 40_700
			}
		],
		...partial
	});
}

describe('kmProblem', () => {
	it('accepts an ordinary reading', () => {
		expect(kmProblem(file(), '2026-12-19', 41_480)).toBeNull();
	});

	it('refuses a lower value and names the entry it clashes with', () => {
		const p = kmProblem(file(), '2026-12-19', 40_000);
		expect(p?.message).toBe("That's lower than 41,250 km on 1 Dec 2026. Odometers only go up.");
		expect(p?.entry).toEqual({ kind: 'reading', id: 'r2' });
		expect(p?.confirm).toBeUndefined();
		const higher = kmProblem(file(), '2026-08-01', 40_800);
		expect(higher?.entry).toEqual({ kind: 'service', id: 's1' });
		expect(kmEntryPath('test-bike', higher?.entry)).toBe('/v/test-bike/log/s1');
		expect(kmEntryPath('test-bike', p?.entry)).toBe('/v/test-bike/history?show=odometer');
	});

	it('questions an extra digit, and accepts it once confirmed', () => {
		const p = kmProblem(file(), '2026-12-19', 412_500);
		expect(p?.confirm).toBe(true);
		expect(p?.message).toContain('371,250 km more than on 1 Dec 2026');
		expect(kmProblem(file(), '2026-12-19', 412_500, { confirmed: true })).toBeNull();
	});

	it("doesn't question a long trip after a long gap", () => {
		// Six months at about 7 km a day, then 3,000 km: within five times the usual.
		expect(kmProblem(file(), '2027-06-01', 44_250)).toBeNull();
	});

	it('leaves out the entry being edited', () => {
		expect(kmProblem(file(), '2026-12-01', 41_000, { except: 'r2' })).toBeNull();
		expect(kmProblem(file(), '2026-12-01', 41_000)).not.toBeNull();
	});
});
