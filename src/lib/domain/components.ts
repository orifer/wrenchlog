/**
 * Tyres and batteries: how old a tyre is by its DOT code, how far it has
 * gone, and whether a battery's last reading looks low.
 */

import type {
	Battery,
	BatteryKind,
	BatteryReading,
	TreadReading,
	Tyre,
	VehicleFile,
	VehicleType
} from '../schemas/vehicle.js';
import { addDays, daysBetween } from './dates.js';
import { formatNumber } from '../format.js';

/** Tyres older than this get a warning: rubber hardens with age, whatever the tread. */
export const TYRE_AGE_WARN_YEARS = 5;
/** …and from this age the advice is to replace them. */
export const TYRE_AGE_REPLACE_YEARS = 10;
/**
 * Resting voltages by battery type: below `low` it wants charging, below
 * `flat` it may not recover. Lead-acid is about 12.4 V at three quarters
 * charged, a 6 V one half that; a lithium (LiFePO4) battery sits higher and
 * falls off sharply near empty. Rough guides: the maker's chart wins.
 */
export const BATTERY_LIMITS: Record<BatteryKind, { low: number; flat: number }> = {
	'lead-12': { low: 12.4, flat: 12.0 },
	'lithium-12': { low: 13.2, flat: 13.0 },
	'lead-6': { low: 6.2, flat: 6.0 }
};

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

/** The places a tyre goes, by vehicle type. "Other…" on the form takes anything else. */
const POSITIONS = {
	motorcycle: ['Front', 'Rear'],
	car: ['Front left', 'Front right', 'Rear left', 'Rear right', 'Spare'],
	other: ['Front', 'Rear']
} as const satisfies Record<VehicleType, readonly string[]>;

export function tyrePositions(type: VehicleType): readonly string[] {
	return POSITIONS[type];
}

/** Every position the form offers, whatever the vehicle. */
export const ALL_TYRE_POSITIONS: readonly string[] = [...new Set(Object.values(POSITIONS).flat())];

/** The positions a new set usually covers: the wheels, not the spare. */
export function setPositions(type: VehicleType): readonly string[] {
	return tyrePositions(type).filter((p) => p !== 'Spare');
}

const POSITION_ORDER = [
	'front',
	'front left',
	'front right',
	'rear',
	'rear left',
	'rear right',
	'spare'
];
function positionRank(position: string): number {
	const i = POSITION_ORDER.indexOf(position.trim().toLowerCase());
	return i === -1 ? POSITION_ORDER.length : i;
}

/** Tyres on the vehicle (front first, spare last) and earlier ones (latest removed first). */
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
	return byDate(battery.readings);
}

/** Tread depths, oldest first. */
export function sortedTread(tyre: Tyre): TreadReading[] {
	return byDate(tyre.tread);
}

/** Oldest first; readings on one day keep the order they were added in. */
function byDate<T extends { date: string }>(list: T[]): T[] {
	return [...list].sort((a, b) => a.date.localeCompare(b.date));
}

export type Charge = 'good' | 'low' | 'flat';

export function charge(volts: number, kind: BatteryKind = 'lead-12'): Charge {
	const { low, flat } = BATTERY_LIMITS[kind];
	return volts < flat ? 'flat' : volts < low ? 'low' : 'good';
}

/** What to do about a battery that isn't 'good'. */
export function chargeAdvice(state: Charge, kind: BatteryKind): string {
	return state === 'flat'
		? 'Flat: charge it now, it may not recover.'
		: `Below ${formatNumber(BATTERY_LIMITS[kind].low, 1)} V resting: give it a charge.`;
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

/**
 * Something on the vehicle to look at: an old tyre or a low battery. Like a
 * task, "soon" is the due-soon colour (check it) and "overdue" red (act now).
 */
export interface ComponentAlert {
	kind: 'tyre' | 'battery';
	id: string;
	level: 'soon' | 'overdue';
	/** "Rear tyre · 7 years old" */
	title: string;
	/** What to do about it. */
	advice: string;
	/** For a chip: "Rear tyre: replace". */
	short: string;
}

/** Old tyres and low batteries still on the vehicle, the urgent ones first. */
export function componentAlerts(file: VehicleFile, today: string): ComponentAlert[] {
	const alerts: ComponentAlert[] = [];
	for (const t of tyreLists(file).fitted) {
		const age = tyreAge(t, today);
		if (!age || age.level === 'ok') continue;
		const replace = age.level === 'replace';
		alerts.push({
			kind: 'tyre',
			id: t.id,
			level: replace ? 'overdue' : 'soon',
			title: `${t.position} tyre · ${age.years} years old`,
			advice: replace
				? 'Ten years or more: replace it, whatever the tread.'
				: `Over ${TYRE_AGE_WARN_YEARS} years: check the sidewalls and tread for cracks.`,
			short: `${t.position} tyre: ${replace ? 'replace' : 'check'}`
		});
	}
	for (const b of batteryLists(file).fitted) {
		const last = sortedReadings(b).at(-1);
		if (!last) continue;
		const state = charge(last.volts, b.kind);
		if (state === 'good') continue;
		const flat = state === 'flat';
		alerts.push({
			kind: 'battery',
			id: b.id,
			level: flat ? 'overdue' : 'soon',
			title: `Battery · ${formatNumber(last.volts, 2)} V`,
			advice: chargeAdvice(state, b.kind),
			short: flat ? 'Battery flat' : 'Battery low'
		});
	}
	// Stable: tyres before the battery within a level.
	return alerts.sort((a, b) => (a.level === b.level ? 0 : a.level === 'overdue' ? -1 : 1));
}

/** How many things to look at: old tyres and low batteries still on the vehicle. */
export function componentWarnings(file: VehicleFile, today: string): number {
	return componentAlerts(file, today).length;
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
export function takeOverTyre(tyres: Tyre[], fitted: Omit<Tyre, 'id' | 'tread'>): void {
	if (fitted.removedDate) return;
	for (const old of tyres) {
		if (!samePosition(old.position, fitted.position) || old.removedDate) continue;
		if (!replaces(fitted.fittedDate, old.fittedDate)) continue;
		old.removedDate = fitted.fittedDate;
		if (fitted.fittedKm !== undefined && (old.fittedKm ?? 0) <= fitted.fittedKm)
			old.removedKm = fitted.fittedKm;
	}
}

/** "Front left" → "front": the axle a side position is on. */
function axleOf(position: string): string | undefined {
	return /^(front|rear) (left|right)$/i.exec(position.trim())?.[1].toLowerCase();
}

/**
 * Fitting a set: each tyre takes over its own position. A tyre recorded for a
 * whole axle ("Front") comes off too when the set covers both sides of it.
 */
export function fitSet(
	tyres: Tyre[],
	set: Omit<Tyre, 'id' | 'tread'>[],
	newId: () => string
): void {
	for (const fitted of set) takeOverTyre(tyres, fitted);
	const sides = new Map<string, Set<string>>();
	for (const fitted of set) {
		const axle = axleOf(fitted.position);
		if (!axle || fitted.removedDate) continue;
		sides.set(axle, (sides.get(axle) ?? new Set()).add(fitted.position.trim().toLowerCase()));
	}
	const first = set[0];
	for (const [axle, both] of sides) {
		if (both.size < 2 || !first) continue;
		takeOverTyre(tyres, { ...first, position: axle });
	}
	for (const fitted of set) tyres.push({ id: newId(), ...fitted, tread: [] });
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
