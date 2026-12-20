/**
 * Everything the vehicle screens show, worked out from one vehicle file:
 * odometer, riding rate, each task's schedule, the road ahead and the systems.
 */

import type { ScheduleSettings } from '../schemas/settings';
import type { ServiceRecord, Task, VehicleFile } from '../schemas/vehicle';
import { daysBetween } from './dates';
import {
	averageKmPerDay,
	bundleUpcoming,
	currentKm,
	kmReadings,
	laidUpDays,
	STATUS_RANK,
	summariseGroups,
	taskSchedule,
	type Bundle,
	type GroupSummary,
	type KmPerDay,
	type KmReading,
	type ScheduledTask
} from './schedule';

/** A last reading older than this makes km-based dates unreliable, so the header says how old it is. */
export const STALE_READING_DAYS = 30;

export interface Overview {
	currentKm?: number;
	/** When the current odometer was read, and whether that was long enough ago to say so. */
	currentKmDate?: string;
	currentKmStale: boolean;
	kmPerDay: KmPerDay | null;
	/** Off the road until this day, still to come: dates by distance start from it. */
	laidUpUntil?: string;
	/** Every task, most urgent first. */
	items: ScheduledTask[];
	/** Overdue tasks, the most overdue first. */
	overdue: ScheduledTask[];
	/** Upcoming tasks that fall due close together, nearest first. */
	bundles: Bundle[];
	/** Scheduled tasks whose last time isn't known, so they can't be placed. */
	unknown: ScheduledTask[];
	/** Due soon or OK but with nothing to place them by (no riding rate for a time-only task). */
	unplaced: ScheduledTask[];
	groups: GroupSummary[];
	/** The next task coming up, not counting overdue ones. */
	next?: ScheduledTask;
	counts: { overdue: number; soon: number };
}

function byUrgency(a: ScheduledTask, b: ScheduledTask): number {
	const rank = STATUS_RANK[a.schedule.status] - STATUS_RANK[b.schedule.status];
	if (rank) return rank;
	const pa = a.schedule.positionKm ?? Infinity;
	const pb = b.schedule.positionKm ?? Infinity;
	if (pa !== pb) return pa - pb;
	const da = a.schedule.remainingDays ?? Infinity;
	const db = b.schedule.remainingDays ?? Infinity;
	if (da !== db) return da - db;
	return a.task.name.localeCompare(b.task.name);
}

export function overview(file: VehicleFile, settings: ScheduleSettings, today: string): Overview {
	const readings = kmReadings(file.odometer, file.services);
	const km = currentKm(readings);
	const kmDate = readings.findLast((r) => r.km === km)?.date;
	const kmPerDay = averageKmPerDay(
		readings,
		today,
		settings.kmPerDayWindowDays,
		file.vehicle.expectedKmPerYear
	);

	const idle = laidUpDays(file.vehicle.laidUpUntil, today);
	const items = file.tasks
		.map((task) => ({
			task,
			schedule: taskSchedule(task, {
				services: file.services,
				currentKm: km,
				today,
				kmPerDay,
				settings,
				laidUpDays: idle
			})
		}))
		.sort(byUrgency);

	const overdue = items.filter((i) => i.schedule.status === 'overdue');
	const bundles = bundleUpcoming(items);
	const upcoming = items.filter((i) => i.schedule.status === 'soon' || i.schedule.status === 'ok');

	return {
		currentKm: km,
		currentKmDate: kmDate,
		currentKmStale: kmDate !== undefined && daysBetween(kmDate, today) > STALE_READING_DAYS,
		kmPerDay,
		laidUpUntil: idle ? file.vehicle.laidUpUntil : undefined,
		items,
		overdue,
		bundles,
		unknown: items.filter((i) => i.schedule.status === 'unknown'),
		unplaced: upcoming.filter((i) => i.schedule.positionKm === undefined),
		groups: summariseGroups(file.groups, items),
		next: bundles[0]?.items[0] ?? upcoming[0],
		counts: {
			overdue: overdue.length,
			soon: items.filter((i) => i.schedule.status === 'soon').length
		}
	};
}

export interface KmConflict {
	/** "below": lower than an earlier reading; "above": higher than a later one. */
	kind: 'below' | 'above';
	reading: KmReading;
}

/**
 * Odometers only go up: a new value must not be lower than a reading on the
 * same day or before, nor higher than a later one. Pass the readings without
 * the one being edited.
 */
export function kmConflict(readings: KmReading[], date: string, km: number): KmConflict | null {
	let below: KmReading | undefined;
	let above: KmReading | undefined;
	for (const r of readings) {
		if (r.date <= date && r.km > km && (!below || r.km > below.km)) below = r;
		if (r.date > date && r.km < km && (!above || r.km < above.km)) above = r;
	}
	if (below) return { kind: 'below', reading: below };
	if (above) return { kind: 'above', reading: above };
	return null;
}

/** A service record's name: its title, or the tasks it covered. */
export function serviceTitle(record: ServiceRecord, tasks: Task[]): string {
	if (record.title) return record.title;
	const names = record.taskIds
		.map((id) => tasks.find((t) => t.id === id)?.name)
		.filter((n): n is string => !!n);
	return names.length ? names.join(', ') : 'Service';
}
