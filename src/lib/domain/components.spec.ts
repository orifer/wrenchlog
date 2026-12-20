import { describe, expect, it } from 'vitest';
import { convert } from '../server/storage/conversions';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type Tyre } from '../schemas/vehicle';
import {
	charge,
	chargeAdvice,
	componentAlerts,
	componentWarnings,
	dotDate,
	fitSet,
	takeOverBattery,
	takeOverTyre,
	tyreAge,
	tyreKm,
	tyreLists,
	tyrePositions
} from './components';

// Made-up example data only.
const tyre = (t: Partial<Tyre>): Tyre => ({
	id: 'x',
	position: 'Front',
	notes: '',
	tread: [],
	...t
});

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

	it('says what to look at, in two levels like tasks', () => {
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
				{ id: 'f', position: 'Front', dot: '1020' },
				{ id: 'r', position: 'Rear', dot: '0116' },
				{ id: 'gone', position: 'Rear', dot: '0110', removedDate: '2020-01-01' }
			],
			batteries: [{ id: 'b', readings: [{ id: 'r1', date: '2027-05-01', volts: 11.6 }] }]
		});
		const alerts = componentAlerts(file, '2027-06-01');
		expect(alerts.map((a) => [a.id, a.level, a.short])).toEqual([
			['r', 'overdue', 'Rear tyre: replace'],
			['b', 'overdue', 'Battery flat'],
			['f', 'soon', 'Front tyre: check']
		]);
		expect(alerts[0].title).toBe('Rear tyre · 11 years old');
		expect(alerts[1].title).toBe('Battery · 11.60 V');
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
		const now = {
			id: 'b',
			kind: 'lead-12' as const,
			fittedDate: '2025-01-01',
			readings: [],
			notes: ''
		};
		takeOverBattery([now], { kind: 'lead-12', fittedDate: '2023-01-01', notes: '' });
		expect(now).not.toHaveProperty('removedDate');
		takeOverBattery([now], { kind: 'lead-12', fittedDate: '2026-06-01', notes: '' });
		expect(now).toMatchObject({ removedDate: '2026-06-01' });
	});
});

describe('batteries', () => {
	it('flags low and flat resting voltages', () => {
		expect(charge(12.7)).toBe('good');
		expect(charge(12.4)).toBe('good');
		expect(charge(12.3)).toBe('low');
		expect(charge(11.8)).toBe('flat');
		expect(charge(12.3, 'lead-12')).toBe('low');
	});

	it('reads the voltage against the battery type', () => {
		expect(charge(6.3, 'lead-6')).toBe('good');
		expect(charge(6.1, 'lead-6')).toBe('low');
		expect(charge(5.9, 'lead-6')).toBe('flat');
		expect(charge(13.3, 'lithium-12')).toBe('good');
		expect(charge(13.1, 'lithium-12')).toBe('low');
		expect(charge(12.8, 'lithium-12')).toBe('flat');
		// What is fine for lead-acid is low for lithium.
		expect(charge(12.7, 'lithium-12')).toBe('flat');
		expect(chargeAdvice('low', 'lead-6')).toBe('Below 6.2 V resting: give it a charge.');
	});
});

describe('schema 8', () => {
	it('keeps batteries as 12 V lead-acid, and tyres without tread readings', () => {
		const old = {
			schemaVersion: 7,
			vehicle: {
				id: 'v1',
				type: 'motorcycle',
				name: 'Test bike',
				createdAt: '2027-01-01T00:00:00.000Z',
				updatedAt: '2027-01-01T00:00:00.000Z'
			},
			tyres: [{ id: 't', position: 'Front' }],
			batteries: [{ id: 'b', readings: [{ id: 'r1', date: '2027-05-01', volts: 12.3 }] }]
		};
		const file = vehicleFileSchema.parse(convert('vehicle', old, VEHICLE_SCHEMA_VERSION).data);
		expect(file.batteries[0].kind).toBe('lead-12');
		expect(file.tyres[0].tread).toEqual([]);
		expect(componentAlerts(file, '2027-06-01').map((a) => a.advice)).toEqual([
			'Below 12.4 V resting: give it a charge.'
		]);
	});

	it('warns by the type: a 6 V battery at 6.3 V is fine, a lithium one at 12.9 V is flat', () => {
		const file = vehicleFileSchema.parse({
			schemaVersion: VEHICLE_SCHEMA_VERSION,
			vehicle: {
				id: 'v1',
				type: 'motorcycle',
				name: 'Test bike',
				createdAt: '2027-01-01T00:00:00.000Z',
				updatedAt: '2027-01-01T00:00:00.000Z'
			},
			batteries: [
				{ id: 'six', kind: 'lead-6', readings: [{ id: 'r1', date: '2027-05-01', volts: 6.3 }] },
				{ id: 'li', kind: 'lithium-12', readings: [{ id: 'r2', date: '2027-05-01', volts: 12.9 }] }
			]
		});
		expect(componentAlerts(file, '2027-06-01').map((a) => [a.id, a.short])).toEqual([
			['li', 'Battery flat']
		]);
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

describe("a car's four wheels", () => {
	it('offers each wheel and the spare for a car, front and rear otherwise', () => {
		expect(tyrePositions('car')).toEqual([
			'Front left',
			'Front right',
			'Rear left',
			'Rear right',
			'Spare'
		]);
		expect(tyrePositions('motorcycle')).toEqual(['Front', 'Rear']);
	});

	it('fits a set: each tyre takes over its own place, the spare stays', () => {
		const tyres = [
			tyre({ id: 'fl', position: 'Front left', fittedDate: '2022-01-01' }),
			tyre({ id: 'rl', position: 'Rear left', fittedDate: '2022-01-01' }),
			tyre({ id: 'spare', position: 'Spare', fittedDate: '2020-01-01' })
		];
		let n = 0;
		const set = ['Front left', 'Front right'].map((position) => ({
			position,
			fittedDate: '2027-04-01',
			fittedKm: 40_000,
			notes: ''
		}));
		fitSet(tyres, set, () => `new${++n}`);
		expect(tyres.find((t) => t.id === 'fl')).toMatchObject({
			removedDate: '2027-04-01',
			removedKm: 40_000
		});
		expect(tyres.find((t) => t.id === 'rl')?.removedDate).toBeUndefined();
		expect(tyres.find((t) => t.id === 'spare')?.removedDate).toBeUndefined();
		expect(tyres.filter((t) => !t.removedDate).map((t) => t.id)).toEqual([
			'rl',
			'spare',
			'new1',
			'new2'
		]);
	});

	it('takes off a tyre recorded for the whole axle only when both sides are new', () => {
		const axle = () => [
			tyre({ id: 'front', position: 'Front', fittedDate: '2022-01-01' }),
			tyre({ id: 'rear', position: 'Rear', fittedDate: '2022-01-01' })
		];
		const fit = (positions: string[]) =>
			positions.map((position) => ({ position, fittedDate: '2027-04-01', notes: '' }));

		const one = axle();
		fitSet(one, fit(['Front left']), () => 'x');
		expect(one.find((t) => t.id === 'front')?.removedDate).toBeUndefined();

		const both = axle();
		fitSet(both, fit(['Front left', 'Front right']), () => 'x');
		expect(both.find((t) => t.id === 'front')?.removedDate).toBe('2027-04-01');
		expect(both.find((t) => t.id === 'rear')?.removedDate).toBeUndefined();
	});

	it("lists a car's tyres front to back, the spare last", () => {
		const file = vehicleFileSchema.parse({
			schemaVersion: VEHICLE_SCHEMA_VERSION,
			vehicle: {
				id: 'v2',
				type: 'car',
				name: 'Test car',
				createdAt: '2027-01-01T00:00:00.000Z',
				updatedAt: '2027-01-01T00:00:00.000Z'
			},
			tyres: ['Spare', 'Rear right', 'Front right', 'Rear left', 'Front left'].map((p) => ({
				id: p.replace(' ', '-'),
				position: p
			}))
		});
		expect(tyreLists(file).fitted.map((t) => t.position)).toEqual([
			'Front left',
			'Front right',
			'Rear left',
			'Rear right',
			'Spare'
		]);
	});
});
