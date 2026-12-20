import { describe, expect, it } from 'vitest';
import {
	costSchema,
	VEHICLE_SCHEMA_VERSION,
	vehicleFileSchema,
	type VehicleFile
} from '../schemas/vehicle';
import { convert } from '../server/storage/conversions';
import { categoryChoices, costYears, kmOn, kmRidden, occurrences, yearCosts } from './costs';

// Made-up example data only.
function file(partial: Partial<VehicleFile> = {}): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v1',
			type: 'motorcycle',
			name: 'Test bike',
			maintenanceBudget: 250,
			createdAt: '2027-01-01T00:00:00.000Z',
			updatedAt: '2027-01-01T00:00:00.000Z'
		},
		...partial
	});
}

const cost = (c: Partial<VehicleFile['costs'][number]>) =>
	costSchema.parse({
		id: 'c',
		category: 'Other',
		amount: 10,
		date: '2027-01-15',
		...c
	});

describe('occurrences', () => {
	it('counts a one-off cost on its day only', () => {
		const c = cost({ date: '2027-03-02' });
		expect(occurrences(c, '2027-01-01', '2027-12-31')).toEqual(['2027-03-02']);
		expect(occurrences(c, '2028-01-01', '2028-12-31')).toEqual([]);
	});

	it('counts a monthly cost every month, keeping the day after short months', () => {
		const c = cost({ date: '2026-12-31', recurrence: 'monthly' });
		expect(occurrences(c, '2027-01-01', '2027-04-30')).toEqual([
			'2027-01-31',
			'2027-02-28',
			'2027-03-31',
			'2027-04-30'
		]);
	});

	it('stops at the end date', () => {
		const c = cost({ date: '2027-01-01', recurrence: 'monthly', endDate: '2027-03-15' });
		expect(occurrences(c, '2027-01-01', '2027-12-31')).toEqual([
			'2027-01-01',
			'2027-02-01',
			'2027-03-01'
		]);
	});

	it('counts a yearly cost on its anniversary', () => {
		const c = cost({ date: '2024-09-14', recurrence: 'yearly' });
		expect(occurrences(c, '2027-01-01', '2027-12-31')).toEqual(['2027-09-14']);
		expect(occurrences(c, '2023-01-01', '2023-12-31')).toEqual([]);
	});
});

describe('km ridden', () => {
	const readings = [
		{ date: '2026-12-01', km: 1000 },
		{ date: '2027-01-31', km: 1600 },
		{ date: '2027-06-30', km: 3100 }
	];

	it('reads the odometer between readings', () => {
		expect(kmOn(readings, '2027-01-01')).toBeCloseTo(1305, 0);
		expect(kmOn(readings, '2026-11-01')).toBeUndefined();
		expect(kmOn(readings, '2027-07-01')).toBeUndefined();
	});

	it('takes a year from 1 January up to the last reading', () => {
		expect(kmRidden(readings, '2027-01-01', '2027-12-31')).toBe(1795);
	});

	it('starts at the first reading when the year starts before it', () => {
		expect(kmRidden(readings, '2026-01-01', '2026-12-31')).toBe(295);
	});

	it("doesn't guess without readings", () => {
		expect(kmRidden(readings, '2028-01-01', '2028-12-31')).toBeUndefined();
		expect(kmRidden([readings[0]], '2026-01-01', '2026-12-31')).toBeUndefined();
	});
});

describe('yearCosts', () => {
	const data = file({
		odometer: [
			{ id: 'r1', date: '2027-01-01', km: 10_000, source: 'manual' },
			{ id: 'r2', date: '2027-06-01', km: 11_000, source: 'manual' }
		],
		tasks: [
			{
				id: 't1',
				groupId: null,
				name: 'Brake pads',
				baseline: {},
				notes: '',
				active: true,
				order: 0
			}
		],
		services: [
			{
				id: 's1',
				date: '2027-03-10',
				dateEstimated: false,
				taskIds: ['t1'],
				title: '',
				notes: '',
				cost: 60,
				attachments: []
			},
			{
				id: 's2',
				date: '2027-04-01',
				dateEstimated: false,
				taskIds: [],
				title: 'Wash',
				notes: '',
				attachments: []
			}
		],
		costs: [
			cost({
				id: 'ins',
				category: 'Insurance',
				amount: 27,
				date: '2026-01-05',
				recurrence: 'monthly'
			}),
			cost({
				id: 'tax',
				title: 'Road tax',
				category: 'Tax',
				amount: 98.5,
				date: '2025-09-14',
				recurrence: 'yearly'
			}),
			cost({ id: 'gloves', title: 'Gloves', category: 'Gear', amount: 45, date: '2027-02-02' })
		]
	});

	it('adds up what has counted so far this year, by category', () => {
		const y = yearCosts(data, 2027, '2027-06-01');
		// Insurance Jan–May (5 × 27) + gloves + brake pads; the tax comes in September.
		expect(y.spent).toBe(240);
		expect(y.byCategory).toEqual([
			{ name: 'Insurance', amount: 135 },
			{ name: 'Maintenance', amount: 60 },
			{ name: 'Gear', amount: 45 }
		]);
		expect(y.maintenance).toBe(60);
		expect(y.budget).toBe(250);
		expect(y.km).toBe(1000);
		expect(y.perKm).toBeCloseTo(0.24);
	});

	it('expects the rest of the year from recurring costs', () => {
		const y = yearCosts(data, 2027, '2027-06-01');
		expect(y.expected).toBe(240 + 7 * 27 + 98.5);
	});

	it('lists a recurring cost once, newest first, with service records by their tasks', () => {
		const y = yearCosts(data, 2027, '2027-06-01');
		expect(y.lines.map((l) => [l.title, l.amount, l.times])).toEqual([
			['Insurance', 135, 5],
			['Brake pads', 60, 1],
			['Gloves', 45, 1]
		]);
		expect(y.lines[1].kind).toBe('service');
	});

	it('counts a whole past year', () => {
		const y = yearCosts(data, 2026, '2027-06-01');
		expect(y.spent).toBe(12 * 27 + 98.5);
		expect(y.expected).toBe(y.spent);
		expect(y.km).toBeUndefined();
	});

	it('offers years from the first cost to now', () => {
		expect(costYears(data, '2027-06-01')).toEqual([2025, 2026, 2027]);
		expect(costYears(file(), '2027-06-01')).toEqual([2027]);
	});

	it('lists costs still to come this year, and reaches a later year with a cost', () => {
		const y = yearCosts(data, 2027, '2027-06-01');
		// Insurance June to December, then the road tax in September.
		expect(y.upcoming.map((l) => [l.title, l.times, l.firstInPeriod])).toEqual([
			['Insurance', 7, '2027-06-05'],
			['Road tax', 1, '2027-09-14']
		]);
		const later = file({
			costs: [cost({ id: 'next', title: 'Insurance 2028', amount: 400, date: '2028-02-01' })]
		});
		expect(costYears(later, '2027-06-01')).toEqual([2027, 2028]);
		const next = yearCosts(later, 2028, '2027-06-01');
		expect(next.spent).toBe(0);
		expect(next.upcoming.map((l) => l.title)).toEqual(['Insurance 2028']);
		expect(next.expected).toBe(400);
	});

	it('leaves out cost per km when the readings cover only part of the year', () => {
		const late = file({
			odometer: [
				{ id: 'r1', date: '2027-11-01', km: 41_000, source: 'manual' },
				{ id: 'r2', date: '2027-12-01', km: 41_300, source: 'manual' }
			],
			costs: [cost({ amount: 400, date: '2027-02-01' })]
		});
		const y = yearCosts(late, 2027, '2027-12-01');
		expect(y.km).toBe(300);
		expect(y.kmSince).toBe('2027-11-01');
		expect(y.perKm).toBeUndefined();
	});

	it('offers the categories already used next to the suggestions', () => {
		expect(categoryChoices(data)).toContain('Insurance');
		expect(categoryChoices(file({ costs: [cost({ category: 'Ferry' })] }))).toContain('Ferry');
	});
});

describe('format 2 files', () => {
	it('get an empty list of costs', () => {
		const old = { schemaVersion: 2, vehicle: {}, services: [] };
		expect(convert('vehicle', old, 3).data).toMatchObject({ schemaVersion: 3, costs: [] });
	});
});
