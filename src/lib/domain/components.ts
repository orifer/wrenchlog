/**
 * Tyres and batteries: how old a tyre is by its DOT code, how far it has
 * gone, and whether a battery's last reading looks low.
 */

import type { Battery, BatteryReading, Tyre, VehicleFile } from '../schemas/vehicle.js';
import { addDays, daysBetween } from './dates.js';

/** Tyres older than this get a warning: rubber hardens with age, whatever the tread. */
export const TYRE_AGE_WARN_YEARS = 5;
/** …and from this age the advice is to replace them. */
export const TYRE_AGE_REPLACE_YEARS = 10;
/** A 12 V battery resting below this is low and wants charging. */
export const BATTERY_LOW_VOLTS = 12.4;
/** …and below this it's flat. */
export const BATTERY_FLAT_VOLTS = 12.0;

/** The Monday of the DOT code's week (ISO weeks), e.g. "2423" → 2023-06-12. */
export function dotDate(dot: string): string | undefined {
	const m = /^(\d{2})(\d{2})$/.exec(dot);
	if (!m) return undefined;
	const week = Number(m[1]);
	const year = 2000 + Number(m[2]);
	if (week < 1 || week > 53) return undefined;
	// ISO week 1 holds 4 January.
	const jan4 = new Date(Date.UTC(year, 0, 4));
	const weekday = (jan4.getUTCDay() + 6) % 7; // Monday = 0
	const monday1 = jan4.toISOString().slice(0, 10);
	return addDays(addDays(monday1, -weekday), (week - 1) * 7);
}

/** Age in whole years from the DOT code. */
export function tyreAgeYears(dot: string, today: string): number | undefined {
	const made = dotDate(dot);
	if (!made) return undefined;
	return Math.max(0, Math.floor(daysBetween(made, today) / 365.25));
}

export type TyreAge = { years: number; level: 'ok' | 'old' | 'replace' };

export function tyreAge(tyre: Tyre, today: string): TyreAge | undefined {
	if (!tyre.dot) return undefined;
	const years = tyreAgeYears(tyre.dot, today);
	if (years === undefined) return undefined;
	const level =
		years >= TYRE_AGE_REPLACE_YEARS ? 'replace' : years >= TYRE_AGE_WARN_YEARS ? 'old' : 'ok';
	return { years, level };
}

/** Distance on the tyre: to today's odometer, or to when it came off. */
export function tyreKm(tyre: Tyre, currentKm: number | undefined): number | undefined {
	const end = tyre.removedDate ? tyre.removedKm : currentKm;
	if (tyre.fittedKm === undefined || end === undefined) return undefined;
	return Math.max(0, end - tyre.fittedKm);
}

const POSITION_ORDER = ['front', 'rear'];
function positionRank(position: string): number {
	const i = POSITION_ORDER.indexOf(position.toLowerCase());
	return i === -1 ? POSITION_ORDER.length : i;
}

/** Tyres on the vehicle (front first) and earlier ones (latest removed first). */
export function tyreLists(file: VehicleFile): { fitted: Tyre[]; removed: Tyre[] } {
	const fitted = file.tyres
		.filter((t) => !t.removedDate)
		.sort(
			(a, b) =>
				positionRank(a.position) - positionRank(b.position) || a.position.localeCompare(b.position)
		);
	const removed = file.tyres
		.filter((t) => t.removedDate)
		.sort((a, b) => b.removedDate!.localeCompare(a.removedDate!));
	return { fitted, removed };
}

/** Readings, oldest first. */
export function sortedReadings(battery: Battery): BatteryReading[] {
	return [...battery.readings].sort((a, b) => a.date.localeCompare(b.date));
}

export type Charge = 'good' | 'low' | 'flat';

export function charge(volts: number): Charge {
	return volts < BATTERY_FLAT_VOLTS ? 'flat' : volts < BATTERY_LOW_VOLTS ? 'low' : 'good';
}

/** Batteries in the vehicle and earlier ones, latest first. */
export function batteryLists(file: VehicleFile): { fitted: Battery[]; removed: Battery[] } {
	const byFitted = (a: Battery, b: Battery) =>
		(b.fittedDate ?? '').localeCompare(a.fittedDate ?? '');
	return {
		fitted: file.batteries.filter((b) => !b.removedDate).sort(byFitted),
		removed: file.batteries
			.filter((b) => b.removedDate)
			.sort((a, b) => b.removedDate!.localeCompare(a.removedDate!))
	};
}

/** Things to look at: old tyres and low batteries still on the vehicle. */
export function componentWarnings(file: VehicleFile, today: string): number {
	const { fitted } = tyreLists(file);
	const tyres = fitted.filter((t) => (tyreAge(t, today)?.level ?? 'ok') !== 'ok').length;
	const batteries = batteryLists(file).fitted.filter((b) => {
		const last = sortedReadings(b).at(-1);
		return last !== undefined && charge(last.volts) !== 'good';
	}).length;
	return tyres + batteries;
}

/** A newer fitting replaces what's in use; an older one is only history. */
function replaces(newFitted: string | undefined, oldFitted: string | undefined): boolean {
	return !!newFitted && (!oldFitted || oldFitted <= newFitted);
}

/** "Front left" and "front left " are the same place. */
export function samePosition(a: string, b: string): boolean {
	return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * A tyre fitted in a position takes over from the one there: it comes off on
 * that day. Adding an older tyre for the record, or one already taken off,
 * changes nothing.
 */
export function takeOverTyre(tyres: Tyre[], fitted: Omit<Tyre, 'id'>): void {
	if (fitted.removedDate) return;
	for (const old of tyres) {
		if (!samePosition(old.position, fitted.position) || old.removedDate) continue;
		if (!replaces(fitted.fittedDate, old.fittedDate)) continue;
		old.removedDate = fitted.fittedDate;
		if (fitted.fittedKm !== undefined && (old.fittedKm ?? 0) <= fitted.fittedKm)
			old.removedKm = fitted.fittedKm;
	}
}

/** A battery fitted takes over from the one in use, unless it's older or already out. */
export function takeOverBattery(
	batteries: Battery[],
	fitted: Omit<Battery, 'id' | 'readings'>
): void {
	if (fitted.removedDate) return;
	for (const old of batteries) {
		if (old.removedDate || !replaces(fitted.fittedDate, old.fittedDate)) continue;
		old.removedDate = fitted.fittedDate;
	}
}
