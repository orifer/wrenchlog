import { describe, expect, it } from 'vitest';
import { convert } from '../server/storage/conversions';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type Tyre } from '../schemas/vehicle';
import {
	charge,
	componentWarnings,
	dotDate,
	takeOverBattery,
	takeOverTyre,
	tyreAge,
	tyreKm,
	tyreLists
} from './components';

// Made-up example data only.
const tyre = (t: Partial<Tyre>): Tyre => ({ id: 'x', position: 'Front', notes: '', ...t });

describe('tyres', () => {
	it('reads the DOT week and year', () => {
		expect(dotDate('0123')).toBe('2023-01-02');
		expect(dotDate('2423')).toBe('2023-06-12');
		expect(dotDate('0121')).toBe('2021-01-04');
		expect(dotDate('5420')).toBeUndefined();
	});

	it('warns from 5 years and says replace from 10', () => {
		expect(tyreAge(tyre({ dot: '2423' }), '2027-06-01')).toEqual({ years: 3, level: 'ok' });
		expect(tyreAge(tyre({ dot: '1020' }), '2027-06-01')).toEqual({ years: 7, level: 'old' });
		expect(tyreAge(tyre({ dot: '0117' }), '2027-06-01')).toEqual({ years: 10, level: 'replace' });
		expect(tyreAge(tyre({}), '2027-06-01')).toBeUndefined();
	});

	it('counts the distance to today or to when it came off', () => {
		expect(tyreKm(tyre({ fittedKm: 10_000 }), 13_500)).toBe(3500);
		expect(
			tyreKm(tyre({ fittedKm: 10_000, removedDate: '2027-01-01', removedKm: 12_000 }), 13_500)
		).toBe(2000);
		expect(tyreKm(tyre({}), 13_500)).toBeUndefined();
	});

	it('lists fitted tyres front first, then earlier ones', () => {
		const file = vehicleFileSchema.parse({
			schemaVersion: VEHICLE_SCHEMA_VERSION,
			vehicle: {
				id: 'v1',
				type: 'motorcycle',
				name: 'Test bike',
				createdAt: '2027-01-01T00:00:00.000Z',
				updatedAt: '2027-01-01T00:00:00.000Z'
			},
			tyres: [
				{ id: 'r', position: 'Rear', dot: '1020' },
				{ id: 'f', position: 'Front', dot: '2423' },
				{ id: 'old', position: 'Rear', removedDate: '2026-05-01' }
			],
			batteries: [{ id: 'b', readings: [{ id: 'r1', date: '2027-05-01', volts: 12.2 }] }]
		});
		const lists = tyreLists(file);
		expect(lists.fitted.map((t) => t.id)).toEqual(['f', 'r']);
		expect(lists.removed.map((t) => t.id)).toEqual(['old']);
		// The 7-year-old rear tyre and the low battery.
		expect(componentWarnings(file, '2027-06-01')).toBe(2);
	});
});

describe('fitting a new one', () => {
	it('takes over from the tyre in that position, but not when back-dated', () => {
		const rear = tyre({ id: 'now', position: 'Rear', fittedDate: '2026-01-01', fittedKm: 20_000 });
		const front = tyre({ id: 'f', position: 'Front', fittedDate: '2026-01-01' });
		takeOverTyre([rear, front], {
			...tyre({ position: 'Rear' }),
			fittedDate: '2024-05-01',
			fittedKm: 12_000
		});
		expect(rear.removedDate).toBeUndefined();
		takeOverTyre([rear, front], {
			...tyre({ position: 'Rear' }),
			fittedDate: '2027-03-01',
			fittedKm: 24_000
		});
		expect(rear).toMatchObject({ removedDate: '2027-03-01', removedKm: 24_000 });
		expect(front.removedDate).toBeUndefined();
	});

	it('matches a typed position whatever its capitals', () => {
		const old = tyre({ id: 'fl', position: 'Front left', fittedDate: '2024-01-01' });
		takeOverTyre([old], { ...tyre({ position: 'front left ' }), fittedDate: '2026-06-01' });
		expect(old.removedDate).toBe('2026-06-01');
	});

	it('takes over from the battery in use, but not when back-dated', () => {
		const now = { id: 'b', fittedDate: '2025-01-01', readings: [], notes: '' };
		takeOverBattery([now], { fittedDate: '2023-01-01', notes: '' });
		expect(now).not.toHaveProperty('removedDate');
		takeOverBattery([now], { fittedDate: '2026-06-01', notes: '' });
		expect(now).toMatchObject({ removedDate: '2026-06-01' });
	});
});

describe('batteries', () => {
	it('flags low and flat resting voltages', () => {
		expect(charge(12.7)).toBe('good');
		expect(charge(12.4)).toBe('good');
		expect(charge(12.3)).toBe('low');
		expect(charge(11.8)).toBe('flat');
	});
});

describe('schema 6', () => {
	it('adds empty tyres and batteries to older files', () => {
		const old = { schemaVersion: 5, vehicle: {}, tools: [] };
		expect(convert('vehicle', old, 6).data).toMatchObject({
			schemaVersion: 6,
			tyres: [],
			batteries: []
		});
	});
});
