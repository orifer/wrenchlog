/**
 * A year in review: distance per month, money, the work done, and what the
 * next year holds. Everything comes from what is recorded; a month the
 * odometer readings don't reach is unknown, not zero.
 */

import type { ServiceRecord, VehicleFile } from '../schemas/vehicle';
import { kmOn, yearCosts, type YearCosts } from './costs';
import { addDays, addMonths } from './dates';
import { serviceTitle } from './overview';
import { kmReadings, type ScheduledTask } from './schedule';

export interface MonthDistance {
	/** The first day of the month. */
	month: string;
	/** Km in the month; undefined when the readings don't reach both of its ends. */
	km?: number;
	/** No reading in the month itself: the distance between readings further apart, shared out evenly. */
	spread: boolean;
	/** Still to come. */
	future: boolean;
	/** Today's month, counted to today. */
	partial: boolean;
}

export interface YearReview {
	year: number;
	/** The years there is anything recorded for, oldest first. */
	years: number[];
	/** Counted to this day: today in the current year. */
	until: string;
	months: MonthDistance[];
	costs: YearCosts;
	services: { id: string; date: string; title: string; km?: number }[];
	/** Each task done in the year, with how many times. */
	work: { id: string; name: string; times: number }[];
	/** For the current year only: tasks expected next year, and the costs already known for it. */
	next?: {
		year: number;
		tasks: { id: string; name: string; date: string }[];
		/** Still due this year, overdue ones included. */
		thisYear: number;
		costs: number;
	};
}

function recordedYears(file: VehicleFile, today: string): number[] {
	const current = Number(today.slice(0, 4));
	const dates = [
		...file.services.map((s) => s.date),
		...file.odometer.map((r) => r.date),
		...file.costs.map((c) => c.date)
	].filter((d) => d <= today);
	const first = dates.length ? Math.min(...dates.map((d) => Number(d.slice(0, 4)))) : current;
	const years: number[] = [];
	for (let y = first; y <= current; y++) years.push(y);
	return years;
}

export function yearReview(
	file: VehicleFile,
	year: number,
	today: string,
	scheduled: ScheduledTask[]
): YearReview {
	const end = `${year}-12-31`;
	const until = today < end ? today : end;
	const readings = kmReadings(file.odometer, file.services);

	const months: MonthDistance[] = [];
	for (let m = 0; m < 12; m++) {
		const month = `${year}-${String(m + 1).padStart(2, '0')}-01`;
		const next = addMonths(month, 1);
		const future = month > until;
		const partial = !future && addDays(next, -1) > until;
		const last = partial ? until : next;
		const a = future ? undefined : kmOn(readings, month);
		const b = future ? undefined : kmOn(readings, last);
		const known = a !== undefined && b !== undefined && b >= a;
		months.push({
			month,
			km: known ? Math.round(b - a) : undefined,
			spread: known && !readings.some((r) => r.date >= month && r.date < next),
			future,
			partial
		});
	}

	const inYear = (s: ServiceRecord) => s.date >= `${year}-01-01` && s.date <= until;
	const services = file.services
		.filter(inYear)
		.sort((a, b) => a.date.localeCompare(b.date))
		.map((s) => ({ id: s.id, date: s.date, title: serviceTitle(s, file.tasks), km: s.km }));
	const times = new Map<string, number>();
	for (const s of file.services.filter(inYear))
		for (const id of new Set(s.taskIds)) times.set(id, (times.get(id) ?? 0) + 1);
	const work = [...times]
		.flatMap(([id, n]) => {
			const task = file.tasks.find((t) => t.id === id);
			return task ? [{ id, name: task.name, times: n }] : [];
		})
		.sort((a, b) => b.times - a.times || a.name.localeCompare(b.name));

	const current = Number(today.slice(0, 4));
	let next: YearReview['next'];
	if (year === current) {
		const from = `${year + 1}-01-01`;
		const to = `${year + 1}-12-31`;
		const active = scheduled.filter((s) => s.task.active);
		next = {
			year: year + 1,
			tasks: active
				.flatMap((s) => {
					const date = s.schedule.predictedDate;
					return date && date >= from && date <= to
						? [{ id: s.task.id, name: s.task.name, date }]
						: [];
				})
				.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name)),
			thisYear: active.filter(
				(s) =>
					s.schedule.status === 'overdue' ||
					(s.schedule.predictedDate !== undefined && s.schedule.predictedDate < from)
			).length,
			costs: yearCosts(file, year + 1, today).expected
		};
	}

	return {
		year,
		years: recordedYears(file, today),
		until,
		months,
		costs: yearCosts(file, year, today),
		services,
		work,
		next
	};
}
