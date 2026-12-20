import { describe, expect, it } from 'vitest';
import { DEFAULT_SCHEDULE_SETTINGS } from '../schemas/settings';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { kmConflict, overview, serviceTitle } from './overview';

// Made-up example data only.
function file(partial: Partial<VehicleFile> = {}): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v1',
			type: 'motorcycle',
			name: 'Test bike',
			expectedKmPerYear: 3650,
			createdAt: '2027-01-01T00:00:00.000Z',
			updatedAt: '2027-01-01T00:00:00.000Z'
		},
		...partial
	});
}

const TODAY = '2027-06-01';

describe('the age of the odometer reading', () => {
	it('says when the current odometer was read and whether that is long ago', () => {
		const odometer = (date: string) => [{ id: 'r1', date, km: 10_000, source: 'manual' as const }];
		const fresh = overview(
			file({ odometer: odometer('2027-05-20') }),
			DEFAULT_SCHEDULE_SETTINGS,
			TODAY
		);
		expect(fresh.currentKmDate).toBe('2027-05-20');
		expect(fresh.currentKmStale).toBe(false);
		const old = overview(
			file({ odometer: odometer('2026-12-01') }),
			DEFAULT_SCHEDULE_SETTINGS,
			TODAY
		);
		expect(old.currentKmStale).toBe(true);
		expect(overview(file(), DEFAULT_SCHEDULE_SETTINGS, TODAY).currentKmStale).toBe(false);
	});
});

describe('overview', () => {
	const data = file({
		odometer: [{ id: 'r1', date: '2027-06-01', km: 10_000, source: 'manual' }],
		groups: [{ id: 'g1', name: 'Engine', order: 0 }],
		tasks: [
			// 500 km past due
			{ id: 'a', groupId: 'g1', name: 'Oil', intervalKm: 1000, baseline: { km: 8500 }, order: 0 },
			// 100 km left: due soon
			{ id: 'b', groupId: 'g1', name: 'Chain', intervalKm: 1000, baseline: { km: 9100 }, order: 1 },
			// 300 km left, bundled with Chain
			{ id: 'c', groupId: null, name: 'Tyres', intervalKm: 1000, baseline: { km: 9300 }, order: 2 },
			// far ahead
			{
				id: 'd',
				groupId: null,
				name: 'Coolant',
				intervalKm: 20_000,
				baseline: { km: 9000 },
				order: 3
			},
			// never done
			{ id: 'e', groupId: null, name: 'Valves', intervalKm: 20_000, order: 4 },
			// no interval
			{ id: 'f', groupId: null, name: 'Wash', order: 5 }
		].map((t) => ({ notes: '', active: true, baseline: {}, ...t }))
	});
	const o = overview(data, DEFAULT_SCHEDULE_SETTINGS, TODAY);

	it('sorts tasks by urgency', () => {
		expect(o.items.map((i) => i.task.id)).toEqual(['a', 'b', 'e', 'c', 'd', 'f']);
	});

	it('counts overdue and due-soon tasks', () => {
		expect(o.counts).toEqual({ overdue: 1, soon: 1 });
		expect(o.overdue.map((i) => i.task.id)).toEqual(['a']);
	});

	it('bundles nearby upcoming tasks and names the next one', () => {
		expect(o.bundles.map((b) => b.items.map((i) => i.task.id))).toEqual([['b', 'c'], ['d']]);
		expect(o.next?.task.id).toBe('b');
	});

	it('lists tasks without a starting point separately', () => {
		expect(o.unknown.map((i) => i.task.id)).toEqual(['e']);
	});

	it('summarises groups by their worst task', () => {
		expect(o.groups.map((g) => [g.group?.name ?? null, g.status])).toEqual([
			['Engine', 'overdue'],
			[null, 'unknown']
		]);
	});

	it('uses the expected km per year without enough readings', () => {
		expect(o.kmPerDay).toEqual({ value: 10, source: 'estimate' });
		expect(o.currentKm).toBe(10_000);
	});
});

describe('kmConflict', () => {
	const readings = [
		{ date: '2027-01-01', km: 1000 },
		{ date: '2027-03-01', km: 2000 },
		{ date: '2027-05-01', km: 3000 }
	];

	it('accepts a value that fits between its neighbours', () => {
		expect(kmConflict(readings, '2027-04-01', 2500)).toBeNull();
		expect(kmConflict(readings, '2027-03-01', 2000)).toBeNull();
		expect(kmConflict(readings, '2027-06-01', 3000)).toBeNull();
	});

	it('refuses a value lower than an earlier reading', () => {
		expect(kmConflict(readings, '2027-04-01', 1500)).toEqual({
			kind: 'below',
			reading: readings[1]
		});
	});

	it('refuses a value higher than a later reading', () => {
		expect(kmConflict(readings, '2027-02-01', 2500)).toEqual({
			kind: 'above',
			reading: readings[1]
		});
	});
});

describe('serviceTitle', () => {
	const tasks = file({
		tasks: [
			{ id: 'a', groupId: null, name: 'Oil', order: 0 },
			{ id: 'b', groupId: null, name: 'Filter', order: 1 }
		].map((t) => ({ notes: '', active: true, baseline: {}, ...t }))
	}).tasks;
	const record = {
		id: 's',
		date: TODAY,
		dateEstimated: false,
		taskIds: ['a', 'b', 'gone'],
		title: '',
		notes: '',
		attachments: []
	};

	it('prefers the title, then the task names', () => {
		expect(serviceTitle({ ...record, title: 'Big service' }, tasks)).toBe('Big service');
		expect(serviceTitle(record, tasks)).toBe('Oil, Filter');
		expect(serviceTitle({ ...record, taskIds: [] }, tasks)).toBe('Service');
	});
});
