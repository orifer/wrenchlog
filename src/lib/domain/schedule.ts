/**
 * Maintenance scheduling: when each task was last done, when it's due next,
 * and whether it's overdue, due soon or OK. Pure functions, no storage.
 */

import type { LastDone, OdometerReading, ServiceRecord, Task, TaskGroup } from '../schemas/vehicle';
import type { DueSoonSettings, ScheduleSettings } from '../schemas/settings';
import { addDays, addMonths, daysBetween, DAYS_PER_MONTH, maxDate } from './dates';

export type Status = 'overdue' | 'soon' | 'ok' | 'unknown' | 'unscheduled' | 'inactive';

/** Order of urgency, most urgent first. */
export const STATUS_RANK: Record<Status, number> = {
	overdue: 0,
	soon: 1,
	unknown: 2,
	ok: 3,
	unscheduled: 4,
	inactive: 5
};

export interface KmReading {
	date: string;
	km: number;
	/** Where the value comes from: an odometer reading or a service record. */
	from?: { kind: 'reading' | 'service'; id: string };
}

/** Every known odometer value: manual readings plus the km of service records. */
export function kmReadings(odometer: OdometerReading[], services: ServiceRecord[]): KmReading[] {
	const readings: KmReading[] = odometer.map((r) => ({
		date: r.date,
		km: r.km,
		from: { kind: 'reading', id: r.id }
	}));
	for (const s of services)
		if (s.km !== undefined)
			readings.push({ date: s.date, km: s.km, from: { kind: 'service', id: s.id } });
	return readings.sort((a, b) => (a.date === b.date ? a.km - b.km : a.date < b.date ? -1 : 1));
}

/** The odometer now: the highest known value. Odometers only go up. */
export function currentKm(readings: KmReading[]): number | undefined {
	let best: number | undefined;
	for (const r of readings) if (best === undefined || r.km > best) best = r.km;
	return best;
}

export interface KmPerDay {
	value: number;
	/** "readings" when worked out from the odometer, "estimate" when from the expected km per year. */
	source: 'readings' | 'estimate';
}

/** Readings must span at least this many days before they're trusted over the estimate. */
export const MIN_SPAN_DAYS = 30;

/**
 * Below this, the readings show a vehicle standing still (a winter in the
 * garage, a project bike), which says nothing about how far it goes when used.
 * About 1 km a month.
 */
export const MIN_KM_PER_DAY = 1 / 30;

/**
 * The odometer on a given day, worked out between the readings either side of
 * it. Before the first reading it is the first reading itself.
 */
function odometerOn(readings: KmReading[], date: string): KmReading {
	let before = readings[0];
	for (const r of readings) {
		if (r.date > date) {
			if (before.date >= date) return before;
			const share = daysBetween(before.date, date) / daysBetween(before.date, r.date);
			return { date, km: before.km + (r.km - before.km) * share };
		}
		before = r;
	}
	return before;
}

/**
 * Average km per day over the recent window. The odometer at the start of the
 * window is worked out between the readings around it, so a reading years
 * before the window doesn't stretch it. Falls back to the vehicle's expected km
 * per year until the readings cover at least a month, and when they show the
 * vehicle hardly moving.
 */
export function averageKmPerDay(
	readings: KmReading[],
	today: string,
	windowDays: number,
	expectedKmPerYear?: number
): KmPerDay | null {
	if (readings.length >= 2) {
		const first = odometerOn(readings, addDays(today, -windowDays));
		const last = readings[readings.length - 1];
		const span = daysBetween(first.date, last.date);
		const distance = last.km - first.km;
		if (span >= MIN_SPAN_DAYS && distance / span >= MIN_KM_PER_DAY) {
			return { value: distance / span, source: 'readings' };
		}
	}
	if (expectedKmPerYear && expectedKmPerYear > 0) {
		return { value: expectedKmPerYear / 365, source: 'estimate' };
	}
	return null;
}

/**
 * Days until a laid-up vehicle is back on the road: no distance is expected
 * before then. 0 when it isn't laid up, or the date has passed.
 */
export function laidUpDays(laidUpUntil: string | undefined, today: string): number {
	return laidUpUntil && laidUpUntil > today ? daysBetween(today, laidUpUntil) : 0;
}

/** When the task was last done: the latest of its baseline and the service records that include it. */
export function lastDone(task: Task, services: ServiceRecord[]): LastDone {
	const done = services.filter((s) => s.taskIds.includes(task.id));
	const kms = done.map((s) => s.km).filter((k): k is number => k !== undefined);
	if (task.baseline.km !== undefined) kms.push(task.baseline.km);
	return {
		date: maxDate([task.baseline.date, ...done.map((s) => s.date)]),
		km: kms.length ? Math.max(...kms) : undefined
	};
}

export interface TaskSchedule {
	status: Status;
	lastDone: LastDone;
	nextKm?: number;
	nextDate?: string;
	/** km left before the km limit; negative when past it. */
	remainingKm?: number;
	/** Days left before the time limit; negative when past it. */
	remainingDays?: number;
	/** Which limit is reached first, when both apply. */
	comesFirst?: 'km' | 'time';
	/** Distance ahead of today's odometer where the task falls due, counting both limits. */
	positionKm?: number;
	/** Expected due date, counting both limits. */
	predictedDate?: string;
}

/**
 * Predictions further ahead than this are left out: at a crawl, a km limit can
 * work out thousands of years away, which is no use and no valid date.
 */
export const MAX_PREDICTION_DAYS = 50 * 365;

function soonWindowKm(intervalKm: number, s: DueSoonSettings): number {
	return Math.min(intervalKm * s.share, s.capKm);
}

function soonWindowDays(intervalMonths: number, s: DueSoonSettings): number {
	return Math.min(intervalMonths * DAYS_PER_MONTH * s.share, s.capDays);
}

export function taskSchedule(
	task: Task,
	ctx: {
		services: ServiceRecord[];
		currentKm?: number;
		today: string;
		kmPerDay: KmPerDay | null;
		settings: ScheduleSettings;
		/** Days the vehicle stays laid up: the km only start to count after them. */
		laidUpDays?: number;
	}
): TaskSchedule {
	const done = lastDone(task, ctx.services);
	if (!task.active) return { status: 'inactive', lastDone: done };
	if (!task.intervalKm && !task.intervalMonths) return { status: 'unscheduled', lastDone: done };

	const result: TaskSchedule = { status: 'ok', lastDone: done };
	const rate = ctx.kmPerDay?.value;

	const hasKm = task.intervalKm !== undefined && done.km !== undefined;
	const hasTime = task.intervalMonths !== undefined && done.date !== undefined;

	if (hasKm) result.nextKm = done.km! + task.intervalKm!;
	if (hasTime) result.nextDate = addMonths(done.date!, task.intervalMonths!);

	const kmKnown = hasKm && ctx.currentKm !== undefined;
	if (kmKnown) result.remainingKm = result.nextKm! - ctx.currentKm!;
	if (hasTime) result.remainingDays = daysBetween(ctx.today, result.nextDate!);

	if (!kmKnown && !hasTime) return { status: 'unknown', lastDone: done, nextKm: result.nextKm };

	// Status: the worse of the two limits.
	const s = ctx.settings.dueSoon;
	const overdue = (kmKnown && result.remainingKm! < 0) || (hasTime && result.remainingDays! < 0);
	const soon =
		(kmKnown && result.remainingKm! <= soonWindowKm(task.intervalKm!, s)) ||
		(hasTime && result.remainingDays! <= soonWindowDays(task.intervalMonths!, s));
	result.status = overdue ? 'overdue' : soon ? 'soon' : 'ok';

	// Where on the road ahead, and roughly when. While laid up nothing is
	// ridden: a time limit that comes up before the end is due right where the
	// odometer stands, and the km left only start to go down after it.
	const idle = ctx.laidUpDays ?? 0;
	const ridingDays = hasTime
		? idle
			? Math.max(0, result.remainingDays! - idle)
			: result.remainingDays!
		: undefined;
	const kmFromTime = ridingDays !== undefined && rate !== undefined ? ridingDays * rate : undefined;
	const daysFromKm =
		kmKnown && rate !== undefined && rate > 0
			? (idle ? Math.max(0, result.remainingKm!) : result.remainingKm!) / rate + idle
			: undefined;

	const positions = [kmKnown ? result.remainingKm : undefined, kmFromTime].filter(
		(v): v is number => v !== undefined
	);
	if (positions.length) result.positionKm = Math.round(Math.min(...positions));

	const days = [daysFromKm, hasTime ? result.remainingDays : undefined].filter(
		(v): v is number => v !== undefined
	);
	const soonest = days.length ? Math.min(...days) : undefined;
	if (soonest !== undefined && soonest <= MAX_PREDICTION_DAYS)
		result.predictedDate = addDays(ctx.today, soonest);

	if (kmKnown && hasTime) {
		if (daysFromKm !== undefined) {
			result.comesFirst = daysFromKm <= result.remainingDays! ? 'km' : 'time';
		} else {
			// No riding data: compare how much of each interval is left.
			const kmShare = result.remainingKm! / task.intervalKm!;
			const timeShare = result.remainingDays! / (task.intervalMonths! * DAYS_PER_MONTH);
			result.comesFirst = kmShare <= timeShare ? 'km' : 'time';
		}
	}

	return result;
}

export interface ScheduledTask {
	task: Task;
	schedule: TaskSchedule;
}

export interface Bundle {
	/** Position of the first task in the bundle, km ahead of today. */
	positionKm: number;
	predictedDate?: string;
	status: 'soon' | 'ok';
	items: ScheduledTask[];
}

/** Tasks due within this distance of the first one are shown, and best done, together. */
export const BUNDLE_WINDOW_KM = 400;

/** Groups upcoming tasks that fall due close together. Expects tasks with a position. */
export function bundleUpcoming(
	items: ScheduledTask[],
	windowKm: number = BUNDLE_WINDOW_KM
): Bundle[] {
	const upcoming = items
		.filter(
			(i) =>
				(i.schedule.status === 'soon' || i.schedule.status === 'ok') &&
				i.schedule.positionKm !== undefined
		)
		.sort((a, b) => a.schedule.positionKm! - b.schedule.positionKm!);

	const bundles: Bundle[] = [];
	for (const item of upcoming) {
		const pos = item.schedule.positionKm!;
		const current = bundles[bundles.length - 1];
		if (current && pos - current.positionKm <= windowKm) {
			current.items.push(item);
			if (item.schedule.status === 'soon') current.status = 'soon';
		} else {
			bundles.push({
				positionKm: pos,
				predictedDate: item.schedule.predictedDate,
				status: item.schedule.status === 'soon' ? 'soon' : 'ok',
				items: [item]
			});
		}
	}
	return bundles;
}

/** Tick spacing for the km scale, so it shows about five marks. */
export function scaleStep(maxKm: number): number {
	const steps = [100, 250, 500, 1000, 2000, 2500, 5000, 10_000, 20_000, 50_000];
	return steps.find((step) => maxKm / step <= 5) ?? 100_000;
}

export interface GroupSummary {
	group: TaskGroup | null;
	status: Status;
	counts: Record<'overdue' | 'soon' | 'ok' | 'unknown', number>;
	items: ScheduledTask[];
}

/** One tile per task group, coloured by its worst task. Ungrouped tasks come last. */
export function summariseGroups(groups: TaskGroup[], items: ScheduledTask[]): GroupSummary[] {
	const sorted = [...groups].sort((a, b) => a.order - b.order);
	const summaries: GroupSummary[] = [...sorted, null].map((group) => {
		const members = items.filter((i) => i.task.groupId === (group?.id ?? null));
		const counts = { overdue: 0, soon: 0, ok: 0, unknown: 0 };
		let status: Status = 'unscheduled';
		for (const m of members) {
			const st = m.schedule.status;
			if (st in counts) counts[st as keyof typeof counts]++;
			if (STATUS_RANK[st] < STATUS_RANK[status]) status = st;
		}
		return { group, status, counts, items: members };
	});
	return summaries.filter((s) => s.group !== null || s.items.length > 0);
}
