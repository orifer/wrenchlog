/**
 * What a vehicle costs: the costs entered by hand plus the service log's
 * costs, by calendar year. Pure functions, no storage.
 */

import type { Cost, VehicleFile } from '../schemas/vehicle';
import { addMonths, daysBetween } from './dates';
import { serviceTitle } from './overview';
import { kmReadings, type KmReading } from './schedule';

/** The category service log costs count under. */
export const MAINTENANCE = 'Maintenance';

/** Offered when adding a cost; any other category can be typed. */
export const SUGGESTED_CATEGORIES = [
	'Insurance',
	'Tax',
	'Inspection',
	'Parts',
	'Gear',
	'Parking'
] as const;

/** The days a cost counts on between `from` and `to`, both included. */
export function occurrences(cost: Cost, from: string, to: string): string[] {
	const last = cost.endDate && cost.endDate < to ? cost.endDate : to;
	if (cost.recurrence === 'once') return cost.date >= from && cost.date <= last ? [cost.date] : [];
	const step = cost.recurrence === 'monthly' ? 1 : 12;
	const out: string[] = [];
	// Always count from the first date, so 31 Jan stays the 31st after February.
	for (let n = 0; ; n += step) {
		const day = addMonths(cost.date, n);
		if (day > last) break;
		if (day >= from) out.push(day);
	}
	return out;
}

/** The odometer on a day, between two readings; undefined outside the readings. */
export function kmOn(readings: KmReading[], date: string): number | undefined {
	if (!readings.length || date < readings[0].date) return undefined;
	let before = readings[0];
	for (const r of readings) {
		if (r.date > date) {
			const span = daysBetween(before.date, r.date);
			if (span <= 0) return before.km;
			return before.km + ((r.km - before.km) * daysBetween(before.date, date)) / span;
		}
		before = r;
	}
	return date === before.date ? before.km : undefined;
}

/** Km ridden between two days, as far as the readings tell; undefined when they don't cover it. */
export function kmRidden(readings: KmReading[], from: string, to: string): number | undefined {
	if (readings.length < 2) return undefined;
	const start = from < readings[0].date ? readings[0].date : from;
	const lastDay = readings[readings.length - 1].date;
	const end = to > lastDay ? lastDay : to;
	if (end <= start) return undefined;
	const a = kmOn(readings, start);
	const b = kmOn(readings, end);
	if (a === undefined || b === undefined || b < a) return undefined;
	return Math.round(b - a);
}

export interface CostLine {
	kind: 'cost' | 'service';
	id: string;
	title: string;
	category: string;
	/** Everything it counts for in the period. */
	amount: number;
	/** The latest day it counted on. */
	date: string;
	recurrence: Cost['recurrence'];
	/** How many times a recurring cost counted. */
	times: number;
	/** A recurring cost's amount each time. */
	each: number;
	firstDate: string;
}

export interface YearCosts {
	year: number;
	/** Counted up to this day: today in the current year, else 31 December. */
	until: string;
	spent: number;
	/** The whole year, recurring costs still to come included. */
	expected: number;
	lines: CostLine[];
	byCategory: { name: string; amount: number }[];
	maintenance: number;
	budget?: number;
	km?: number;
	perKm?: number;
}

const round = (n: number) => Math.round(n * 100) / 100;

function linesBetween(file: VehicleFile, from: string, to: string): CostLine[] {
	const lines: CostLine[] = [];
	for (const cost of file.costs) {
		const days = occurrences(cost, from, to);
		if (!days.length) continue;
		lines.push({
			kind: 'cost',
			id: cost.id,
			title: cost.title || cost.category,
			category: cost.category,
			amount: round(cost.amount * days.length),
			date: days[days.length - 1],
			recurrence: cost.recurrence,
			times: days.length,
			each: cost.amount,
			firstDate: cost.date
		});
	}
	for (const s of file.services) {
		if (s.cost === undefined || s.date < from || s.date > to) continue;
		lines.push({
			kind: 'service',
			id: s.id,
			title: serviceTitle(s, file.tasks),
			category: MAINTENANCE,
			amount: s.cost,
			date: s.date,
			recurrence: 'once',
			times: 1,
			each: s.cost,
			firstDate: s.date
		});
	}
	return lines.sort((a, b) => (a.date === b.date ? b.amount - a.amount : a.date < b.date ? 1 : -1));
}

const sum = (lines: CostLine[]) => round(lines.reduce((total, l) => total + l.amount, 0));

/** The costs of one calendar year. */
export function yearCosts(file: VehicleFile, year: number, today: string): YearCosts {
	const from = `${year}-01-01`;
	const end = `${year}-12-31`;
	const until = today < end ? today : end;
	const lines = until >= from ? linesBetween(file, from, until) : [];

	const categories = new Map<string, number>();
	for (const l of lines) categories.set(l.category, (categories.get(l.category) ?? 0) + l.amount);
	const byCategory = [...categories]
		.map(([name, amount]) => ({ name, amount: round(amount) }))
		.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

	const spent = sum(lines);
	const km = kmRidden(kmReadings(file.odometer, file.services), from, until);
	return {
		year,
		until,
		spent,
		expected: until === end ? spent : sum(linesBetween(file, from, end)),
		lines,
		byCategory,
		maintenance: round(categories.get(MAINTENANCE) ?? 0),
		budget: file.vehicle.maintenanceBudget,
		km,
		perKm: km ? spent / km : undefined
	};
}

/** Years with costs, oldest first, up to the current year. */
export function costYears(file: VehicleFile, today: string): number[] {
	const current = Number(today.slice(0, 4));
	let first = current;
	for (const c of file.costs) first = Math.min(first, Number(c.date.slice(0, 4)));
	for (const s of file.services) {
		if (s.cost !== undefined) first = Math.min(first, Number(s.date.slice(0, 4)));
	}
	const years: number[] = [];
	for (let y = first; y <= current; y++) years.push(y);
	return years;
}

/** Categories to offer: the suggestions plus the ones this vehicle already uses. */
export function categoryChoices(file: VehicleFile): string[] {
	const out: string[] = [...SUGGESTED_CATEGORIES];
	for (const c of file.costs) {
		if (!out.some((o) => o.toLowerCase() === c.category.toLowerCase())) out.push(c.category);
	}
	return out;
}
