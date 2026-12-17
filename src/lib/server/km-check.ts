import { kmConflict } from '../domain/overview';
import { kmReadings } from '../domain/schedule';
import type { VehicleFile } from '../schemas/vehicle';
import { formatDate, formatKm } from '../format';

/**
 * A message when a km value doesn't fit the vehicle's other readings, or null.
 * `except` leaves out the reading or service record being edited.
 */
export function kmProblem(
	file: VehicleFile,
	date: string,
	km: number,
	except?: string
): string | null {
	const readings = kmReadings(
		file.odometer.filter((r) => r.id !== except),
		file.services.filter((s) => s.id !== except)
	);
	const conflict = kmConflict(readings, date, km);
	if (!conflict) return null;
	const { reading } = conflict;
	return conflict.kind === 'below'
		? `That's lower than ${formatKm(reading.km)} km on ${formatDate(reading.date)}. Odometers only go up.`
		: `That's higher than ${formatKm(reading.km)} km on the later date ${formatDate(reading.date)}.`;
}
