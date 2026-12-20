import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { DEFAULT_SCHEDULE_SETTINGS } from '../schemas/settings';
import { overview } from './overview';
import { yearReview } from './year';

// Made-up example data only.
function file(partial: Partial<z.input<typeof vehicleFileSchema>> = {}): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v1',
			type: 'motorcycle',
			name: 'Test bike',
			createdAt: '2027-01-01T00:00:00.000Z',
			updatedAt: '2027-01-01T00:00:00.000Z'
		},
		...partial
	});
}

const task = (id: string, name: string, extra = {}) => ({
	id,
	groupId: null,
	name,
	baseline: {},
	notes: '',
	active: true,
	order: 0,
	...extra
});
const service = (id: string, date: string, taskIds: string[], extra = {}) => ({
	id,
	date,
	taskIds,
	...extra
});
const reading = (id: string, date: string, km: number) => ({
	id,
	date,
	km,
	source: 'manual' as const
});

const review = (f: VehicleFile, year: number, today: string) =>
	yearReview(f, year, today, overview(f, DEFAULT_SCHEDULE_SETTINGS, today).items);

describe('yearReview: distance per month', () => {
	const data = file({
		odometer: [
			reading('r1', '2027-01-01', 20_000),
			reading('r2', '2027-02-01', 20_310),
			// Nothing in March or April: their share of the next reading is spread.
			reading('r3', '2027-05-01', 20_910),
			reading('r4', '2027-05-20', 21_100)
		]
	});

	it('counts each month from the readings, and marks the shared-out ones', () => {
		const r = review(data, 2027, '2027-05-20');
		const m = r.months;
		expect(m[0]).toMatchObject({ km: 310, spread: false, future: false, partial: false });
		// 600 km over the 89 days from 1 February to 1 May, by the days in each month.
		expect(m[1]).toMatchObject({ km: 189, spread: false });
		expect(m[2]).toMatchObject({ km: 209, spread: true });
		expect(m[3]).toMatchObject({ km: 202, spread: true });
		// May is counted to today.
		expect(m[4]).toMatchObject({ km: 190, spread: false, partial: true });
		expect(m[5]).toMatchObject({ km: undefined, future: true });
	});

	it('leaves months the readings do not reach unknown, not zero', () => {
		const r = review(data, 2026, '2027-05-20');
		expect(r.months.every((m) => m.km === undefined && !m.future)).toBe(true);
		const later = review(data, 2027, '2027-08-15');
		expect(later.months[5].km).toBeUndefined();
		expect(later.months[6].km).toBeUndefined();
	});
});

describe('yearReview: work and money', () => {
	const data = file({
		tasks: [task('t1', 'Brake fluid'), task('t2', 'Air filter')],
		services: [
			service('s1', '2027-03-10', ['t1', 't2'], { cost: 85, km: 20_500 }),
			service('s2', '2027-09-02', ['t2'], { title: 'Autumn check' }),
			service('s3', '2026-11-02', ['t1'])
		],
		costs: [{ id: 'c1', category: 'Insurance', amount: 120, date: '2027-02-01' }]
	});

	it('lists the services of the year and each task with how many times', () => {
		const r = review(data, 2027, '2027-12-31');
		expect(r.services.map((s) => [s.date, s.title])).toEqual([
			['2027-03-10', 'Brake fluid, Air filter'],
			['2027-09-02', 'Autumn check']
		]);
		expect(r.work).toEqual([
			{ id: 't2', name: 'Air filter', times: 2 },
			{ id: 't1', name: 'Brake fluid', times: 1 }
		]);
		expect(r.costs.spent).toBe(205);
	});

	it('offers every year with anything recorded, up to now', () => {
		expect(review(data, 2027, '2028-01-05').years).toEqual([2026, 2027, 2028]);
		expect(review(file(), 2028, '2028-01-05').years).toEqual([2028]);
	});
});

describe('yearReview: next year', () => {
	const data = file({
		odometer: [reading('r1', '2027-01-01', 20_000)],
		tasks: [
			task('t1', 'Brake fluid', { intervalMonths: 24 }),
			task('t2', 'Fork oil', { intervalMonths: 12 }),
			task('t3', 'Paused', { intervalMonths: 12, active: false })
		],
		services: [service('s1', '2027-03-10', ['t1', 't3']), service('s2', '2027-01-20', ['t2'])],
		costs: [
			{ id: 'c1', category: 'Insurance', amount: 120, date: '2027-02-01', recurrence: 'yearly' }
		]
	});

	it('shows the tasks expected next year and the known costs, for the current year only', () => {
		const r = review(data, 2027, '2027-06-01');
		expect(r.next).toMatchObject({
			year: 2028,
			tasks: [{ id: 't2', name: 'Fork oil', date: '2028-01-20' }],
			thisYear: 0,
			costs: 120
		});
		expect(review(data, 2027, '2028-03-01').next).toBeUndefined();
	});
});
