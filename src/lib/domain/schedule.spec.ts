import { describe, expect, it } from 'vitest';
import type { ServiceRecord, Task } from '../schemas/vehicle';
import { DEFAULT_SCHEDULE_SETTINGS } from '../schemas/settings';
import {
	averageKmPerDay,
	bundleUpcoming,
	currentKm,
	kmReadings,
	laidUpDays,
	lastDone,
	scaleStep,
	summariseGroups,
	taskSchedule,
	type ScheduledTask
} from './schedule';

// Made-up example data only.
function task(partial: Partial<Task> = {}): Task {
	return {
		id: 't1',
		groupId: null,
		name: 'Engine oil – renew',
		baseline: {},
		notes: '',
		active: true,
		order: 0,
		...partial
	};
}

function service(partial: Partial<ServiceRecord>): ServiceRecord {
	return {
		id: 's1',
		date: '2027-01-01',
		dateEstimated: false,
		taskIds: [],
		title: '',
		notes: '',
		attachments: [],
		...partial
	};
}

const TODAY = '2027-06-01';
const RATE = { value: 10, source: 'readings' as const };
const ctx = (over: Partial<Parameters<typeof taskSchedule>[1]> = {}) => ({
	services: [],
	currentKm: 20_000,
	today: TODAY,
	kmPerDay: RATE,
	settings: DEFAULT_SCHEDULE_SETTINGS,
	...over
});

describe('lastDone', () => {
	it('takes the latest of the baseline and the service records', () => {
		const t = task({ baseline: { date: '2026-05-01', km: 15_000 } });
		const services = [
			service({ id: 'a', date: '2027-02-01', km: 18_000, taskIds: ['t1'] }),
			service({ id: 'b', date: '2027-04-01', km: 19_000, taskIds: ['other'] })
		];
		expect(lastDone(t, services)).toEqual({ date: '2027-02-01', km: 18_000 });
	});

	it('is unaffected by back-dated records', () => {
		const t = task({ baseline: { date: '2027-03-01', km: 19_500 } });
		const services = [service({ date: '2026-01-01', km: 12_000, taskIds: ['t1'] })];
		expect(lastDone(t, services)).toEqual({ date: '2027-03-01', km: 19_500 });
	});

	it('keeps unknown parts unknown', () => {
		expect(lastDone(task(), [])).toEqual({ date: undefined, km: undefined });
	});
});

describe('taskSchedule', () => {
	it('is OK well inside both limits', () => {
		const t = task({
			intervalKm: 6000,
			intervalMonths: 12,
			baseline: { date: '2027-03-01', km: 19_000 }
		});
		const s = taskSchedule(t, ctx());
		expect(s.status).toBe('ok');
		expect(s.nextKm).toBe(25_000);
		expect(s.nextDate).toBe('2028-03-01');
		expect(s.remainingKm).toBe(5000);
	});

	it('picks the limit that comes first', () => {
		const t = task({
			intervalKm: 6000,
			intervalMonths: 12,
			baseline: { date: '2027-03-01', km: 19_000 }
		});
		const s = taskSchedule(t, ctx());
		// 5000 km at 10 km/day is 500 days; the time limit is 274 days away.
		expect(s.remainingDays).toBe(274);
		expect(s.comesFirst).toBe('time');
		expect(s.positionKm).toBe(2740);
		expect(s.predictedDate).toBe('2028-03-01');
	});

	it('is overdue past either limit', () => {
		const byKm = task({ intervalKm: 1000, baseline: { km: 18_000 } });
		expect(taskSchedule(byKm, ctx()).status).toBe('overdue');
		expect(taskSchedule(byKm, ctx()).remainingKm).toBe(-1000);

		const byTime = task({ intervalMonths: 12, baseline: { date: '2026-01-01' } });
		expect(taskSchedule(byTime, ctx()).status).toBe('overdue');
	});

	it('is due soon in the last 10% of the interval, capped at 500 km', () => {
		// 300 km interval: due soon only in the last 30 km.
		const chain = task({ intervalKm: 300, baseline: { km: 19_750 } });
		expect(taskSchedule(chain, ctx()).status).toBe('ok'); // 50 km left
		const chainSoon = task({ intervalKm: 300, baseline: { km: 19_720 } });
		expect(taskSchedule(chainSoon, ctx()).status).toBe('soon'); // 20 km left

		// 20,000 km interval: 10% would be 2,000 km, capped at 500.
		const long = task({ intervalKm: 20_000, baseline: { km: 1_400 } });
		expect(taskSchedule(long, ctx()).status).toBe('ok'); // 1,400 km left
		const longSoon = task({ intervalKm: 20_000, baseline: { km: 400 } });
		expect(taskSchedule(longSoon, ctx()).status).toBe('soon'); // 400 km left
	});

	it('is due soon within 30 days for long time intervals', () => {
		const t = task({ intervalMonths: 24, baseline: { date: '2025-06-20' } });
		expect(taskSchedule(t, ctx()).status).toBe('soon'); // 19 days left
		const later = task({ intervalMonths: 24, baseline: { date: '2025-07-20' } });
		expect(taskSchedule(later, ctx()).status).toBe('ok');
	});

	it('treats due today as due soon, not overdue', () => {
		const t = task({ intervalKm: 1000, baseline: { km: 19_000 } });
		expect(taskSchedule(t, ctx()).status).toBe('soon');
	});

	it('uses whichever part is known', () => {
		const onlyDate = task({
			intervalKm: 6000,
			intervalMonths: 12,
			baseline: { date: '2027-01-01' }
		});
		const s = taskSchedule(onlyDate, ctx());
		expect(s.status).toBe('ok');
		expect(s.nextKm).toBeUndefined();
		expect(s.comesFirst).toBeUndefined();
	});

	it('is unknown when nothing about the last time is known', () => {
		expect(taskSchedule(task({ intervalKm: 6000 }), ctx()).status).toBe('unknown');
		const noOdometer = task({ intervalKm: 6000, baseline: { km: 10_000 } });
		expect(taskSchedule(noOdometer, ctx({ currentKm: undefined })).status).toBe('unknown');
	});

	it('reports tasks without an interval and inactive tasks', () => {
		expect(taskSchedule(task(), ctx()).status).toBe('unscheduled');
		expect(taskSchedule(task({ intervalKm: 100, active: false }), ctx()).status).toBe('inactive');
	});

	it('compares interval shares when the riding rate is unknown', () => {
		const t = task({
			intervalKm: 6000,
			intervalMonths: 12,
			baseline: { date: '2027-03-01', km: 19_000 }
		});
		const s = taskSchedule(t, ctx({ kmPerDay: null }));
		// 5000/6000 of the km left vs 274/365 of the time left.
		expect(s.comesFirst).toBe('time');
		expect(s.positionKm).toBe(5000);
	});
});

describe('averageKmPerDay', () => {
	const readings = [
		{ date: '2026-01-01', km: 10_000 },
		{ date: '2026-06-01', km: 11_000 },
		{ date: '2027-06-01', km: 14_650 }
	];

	it('uses the readings over the window, anchored before it', () => {
		const rate = averageKmPerDay(readings, '2027-06-01', 365);
		expect(rate?.source).toBe('readings');
		expect(rate?.value).toBeCloseTo(10, 5);
	});

	it('falls back to the expected km per year with too little history', () => {
		const short = [
			{ date: '2027-05-20', km: 100 },
			{ date: '2027-06-01', km: 300 }
		];
		expect(averageKmPerDay(short, '2027-06-01', 365, 3650)).toEqual({
			value: 10,
			source: 'estimate'
		});
		expect(averageKmPerDay([], '2027-06-01', 365)).toBeNull();
	});

	it('works out the odometer at the start of the window between readings', () => {
		// One old reading, then a busy year, then a quiet one: the window sees the quiet one.
		const sparse = [
			{ date: '2020-01-01', km: 0 },
			{ date: '2026-01-01', km: 60_000 },
			{ date: '2026-12-01', km: 61_000 }
		];
		const rate = averageKmPerDay(sparse, '2026-12-01', 365);
		expect(rate?.source).toBe('readings');
		// Starting from 2020 gave 24 km a day. From the odometer worked out for
		// 1 Dec 2025 (about 59,150 km) it is about 1,850 km in 365 days.
		expect(rate!.value).toBeCloseTo(5.07, 1);
	});

	it("doesn't take a vehicle standing still as its pace", () => {
		const parked = [
			{ date: '2026-09-01', km: 12_000 },
			{ date: '2026-12-01', km: 12_001 }
		];
		expect(averageKmPerDay(parked, '2026-12-01', 365, 3650)).toEqual({
			value: 10,
			source: 'estimate'
		});
		expect(averageKmPerDay(parked, '2026-12-01', 365)).toBeNull();
	});
});

describe('readings', () => {
	it('merges manual readings and service km, and takes the highest as current', () => {
		const r = kmReadings(
			[{ id: 'o', date: '2027-02-01', km: 1500, source: 'manual' }],
			[service({ date: '2027-01-01', km: 1000 }), service({ id: 'x', date: '2027-03-01' })]
		);
		expect(r).toEqual([
			{ date: '2027-01-01', km: 1000, from: { kind: 'service', id: 's1' } },
			{ date: '2027-02-01', km: 1500, from: { kind: 'reading', id: 'o' } }
		]);
		expect(currentKm(r)).toBe(1500);
		expect(currentKm([])).toBeUndefined();
	});
});

describe('bundleUpcoming', () => {
	const item = (
		id: string,
		positionKm: number,
		status: 'soon' | 'ok' | 'overdue' = 'ok'
	): ScheduledTask => ({
		task: task({ id }),
		schedule: { status, lastDone: {}, positionKm }
	});

	it('groups tasks due close together and skips overdue ones', () => {
		const bundles = bundleUpcoming([
			item('c', 900),
			item('a', 180, 'soon'),
			item('b', 500),
			item('d', 2000),
			item('x', -50, 'overdue')
		]);
		expect(bundles.map((b) => b.items.map((i) => i.task.id))).toEqual([['a', 'b'], ['c'], ['d']]);
		expect(bundles[0].status).toBe('soon');
		expect(bundles[1].status).toBe('ok');
	});
});

describe('scaleStep', () => {
	it('keeps about five marks', () => {
		expect(scaleStep(400)).toBe(100);
		expect(scaleStep(2000)).toBe(500);
		expect(scaleStep(9000)).toBe(2000);
	});
});

describe('summariseGroups', () => {
	it('colours each group by its worst task and lists ungrouped tasks last', () => {
		const groups = [
			{ id: 'g2', name: 'Brakes', order: 2 },
			{ id: 'g1', name: 'Engine', order: 1 }
		];
		const items: ScheduledTask[] = [
			{ task: task({ id: 'a', groupId: 'g1' }), schedule: { status: 'ok', lastDone: {} } },
			{ task: task({ id: 'b', groupId: 'g1' }), schedule: { status: 'overdue', lastDone: {} } },
			{ task: task({ id: 'c', groupId: 'g2' }), schedule: { status: 'soon', lastDone: {} } },
			{ task: task({ id: 'd', groupId: null }), schedule: { status: 'unknown', lastDone: {} } }
		];
		const summary = summariseGroups(groups, items);
		expect(summary.map((s) => [s.group?.name ?? null, s.status])).toEqual([
			['Engine', 'overdue'],
			['Brakes', 'soon'],
			[null, 'unknown']
		]);
		expect(summary[0].counts).toEqual({ overdue: 1, soon: 0, ok: 1, unknown: 0 });
	});
});

describe('laid up', () => {
	// Back on the road on 1 Sep: 92 days from today.
	const idle = laidUpDays('2027-09-01', TODAY);
	const kmTask = task({ id: 'km', intervalKm: 400, baseline: { km: 19_800 } });
	const timeTask = task({ id: 'time', intervalMonths: 12, baseline: { date: '2026-07-15' } });

	it('counts the days to the end, and nothing once it has passed', () => {
		expect(idle).toBe(92);
		expect(laidUpDays('2027-05-01', TODAY)).toBe(0);
		expect(laidUpDays(TODAY, TODAY)).toBe(0);
		expect(laidUpDays(undefined, TODAY)).toBe(0);
	});

	it('starts the km after the lay-up, and leaves the status alone', () => {
		const riding = taskSchedule(kmTask, ctx());
		const stored = taskSchedule(kmTask, ctx({ laidUpDays: idle }));
		expect(riding.predictedDate).toBe('2027-06-21');
		expect(stored.predictedDate).toBe('2027-09-21');
		expect(stored.positionKm).toBe(200);
		expect(stored.status).toBe(riding.status);
		expect(stored.remainingKm).toBe(riding.remainingKm);
	});

	it('puts a time limit that comes up during the lay-up where the odometer stands', () => {
		const items = [kmTask, timeTask].map((t) => ({
			task: t,
			schedule: taskSchedule(t, ctx({ laidUpDays: idle }))
		}));
		expect(items[1].schedule).toMatchObject({ positionKm: 0, predictedDate: '2027-07-15' });
		// One stop: the time task now, the km task 200 km later, after the lay-up.
		const [bundle, ...rest] = bundleUpcoming(items);
		expect(rest).toEqual([]);
		expect(bundle.positionKm).toBe(0);
		expect(bundle.predictedDate).toBe('2027-07-15');
		expect(bundle.items.map((i) => [i.task.id, i.schedule.predictedDate])).toEqual([
			['time', '2027-07-15'],
			['km', '2027-09-21']
		]);
	});

	it('can make the time limit come first', () => {
		const both = task({
			intervalKm: 1000,
			intervalMonths: 6,
			baseline: { km: 19_300, date: '2027-03-11' }
		});
		expect(taskSchedule(both, ctx()).comesFirst).toBe('km');
		expect(taskSchedule(both, ctx({ laidUpDays: idle }))).toMatchObject({
			comesFirst: 'time',
			positionKm: 100,
			predictedDate: '2027-09-11'
		});
	});
});
