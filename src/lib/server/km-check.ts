import { kmConflict } from '../domain/overview';
import { daysBetween } from '../domain/dates';
import { averageKmPerDay, kmReadings, type KmReading } from '../domain/schedule';
import type { VehicleFile } from '../schemas/vehicle';
import { formatDate, formatDistance } from '../format';
import type { DistanceUnit } from '../units';

export interface KmProblem {
	message: string;
	/** The reading or service the value clashes with, so it can be opened and fixed. */
	entry?: NonNullable<KmReading['from']>;
	/** The value is possible but unlikely: it can be saved once confirmed. */
	confirm?: true;
}

/** A jump is questioned when it is more than this many times the usual distance for the days between… */
const JUMP_FACTOR = 5;
/** …and more than this, so a weekend trip after a quiet month isn't. */
const JUMP_MIN_KM = 2000;
/** The pace assumed when nothing else is known: 18,000 km a year. */
const FALLBACK_KM_PER_DAY = 50;

/**
 * A problem when a km value doesn't fit the vehicle's other readings, or null.
 * Lower than an earlier reading or higher than a later one is refused. Far
 * more than the usual distance since the reading before, such as an extra
 * digit, is questioned unless `confirmed`. `except` leaves out the reading or
 * service record being edited.
 */
export function kmProblem(
	file: VehicleFile,
	date: string,
	km: number,
	opts: { except?: string; unit?: DistanceUnit; confirmed?: boolean } = {}
): KmProblem | null {
	const unit = opts.unit ?? 'km';
	const readings = kmReadings(
		file.odometer.filter((r) => r.id !== opts.except),
		file.services.filter((s) => s.id !== opts.except)
	);
	const conflict = kmConflict(readings, date, km);
	if (conflict) {
		const { reading } = conflict;
		return {
			message:
				conflict.kind === 'below'
					? `That's lower than ${formatDistance(reading.km, unit)} on ${formatDate(reading.date)}. Odometers only go up.`
					: `That's higher than ${formatDistance(reading.km, unit)} on the later date ${formatDate(reading.date)}.`,
			entry: reading.from
		};
	}
	if (opts.confirmed) return null;

	const before = readings.filter((r) => r.date <= date);
	const prior = before[before.length - 1];
	if (!prior) return null;
	const days = Math.max(1, daysBetween(prior.date, date));
	const rate =
		averageKmPerDay(before, date, 365, file.vehicle.expectedKmPerYear)?.value ??
		FALLBACK_KM_PER_DAY;
	const jump = km - prior.km;
	if (jump <= Math.max(JUMP_MIN_KM, JUMP_FACTOR * rate * days)) return null;
	return {
		message: `That's ${formatDistance(jump, unit)} more than on ${formatDate(prior.date)}, far more than usual. Check for an extra digit, or confirm it below.`,
		confirm: true
	};
}

/** The odometer fields of a failed form when the odometer wasn't the problem. */
export const NO_KM_PROBLEM: { kmEntry?: string; confirmKm?: true } = {};

/** Where to fix the entry a value clashes with: a service record, or the history's readings. */
export function kmEntryPath(slug: string, entry: KmProblem['entry']): string | undefined {
	if (!entry) return undefined;
	return entry.kind === 'service'
		? `/v/${slug}/log/${entry.id}`
		: `/v/${slug}/history?show=odometer`;
}
