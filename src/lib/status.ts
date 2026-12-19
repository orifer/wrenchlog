/** A task's status in words, for lists, chips and tiles. */

import type { TaskSchedule } from './domain/schedule.js';
import { formatDays, formatDistance, formatWhen } from './format.js';
import type { DistanceUnit } from './units.js';

/** Which limit to talk about: the one that comes first, else whichever is known. */
function useKm(s: TaskSchedule): boolean {
	if (s.remainingKm === undefined) return false;
	if (s.remainingDays === undefined) return true;
	if (s.status === 'overdue') return s.remainingKm < 0;
	return s.comesFirst !== 'time';
}

/** e.g. "Overdue by 834 km", "Due in 181 km", "Due in 34 days", "Jun 2027". */
export function statusLine(s: TaskSchedule, today: string, unit: DistanceUnit = 'km'): string {
	switch (s.status) {
		case 'inactive':
			return 'Paused';
		case 'unscheduled':
			return 'No interval set';
		case 'unknown':
			return 'Last time not known';
		case 'overdue':
			return useKm(s)
				? `Overdue by ${formatDistance(-s.remainingKm!, unit)}`
				: `Overdue by ${formatDays(s.remainingDays!)}`;
		default: {
			const when = useKm(s)
				? `in ${formatDistance(s.remainingKm!, unit)}`
				: formatWhen(s.nextDate!, today);
			return s.status === 'soon' ? `Due ${when}` : capitalise(when);
		}
	}
}

/** How far past due, for the "Behind you" chips: "+834 km", "+6 mo". */
export function overdueBy(s: TaskSchedule, unit: DistanceUnit = 'km'): string {
	return useKm(s)
		? `+${formatDistance(-s.remainingKm!, unit)}`
		: `+${formatDays(s.remainingDays!)}`;
}

function capitalise(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}
