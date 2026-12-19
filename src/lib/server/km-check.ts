import { kmConflict } from '../domain/overview';
import { kmReadings } from '../domain/schedule';
import type { VehicleFile } from '../schemas/vehicle';
import { formatDate, formatDistance } from '../format';
import type { DistanceUnit } from '../units';

/**
 * A message when a km value doesn't fit the vehicle's other readings, or null.
 * `except` leaves out the reading or service record being edited.
 */
export function kmProblem(
	file: VehicleFile,
	date: string,
	km: number,
	except?: string,
	unit: DistanceUnit = 'km'
): string | null {
	const readings = kmReadings(
		file.odometer.filter((r) => r.id !== except),
		file.services.filter((s) => s.id !== except)
	);
	const conflict = kmConflict(readings, date, km);
	if (!conflict) return null;
	const { reading } = conflict;
	return conflict.kind === 'below'
		? `That's lower than ${formatDistance(reading.km, unit)} on ${formatDate(reading.date)}. Odometers only go up.`
		: `That's higher than ${formatDistance(reading.km, unit)} on the later date ${formatDate(reading.date)}.`;
}
