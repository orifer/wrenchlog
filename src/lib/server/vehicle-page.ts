/** Shared steps for the vehicle screens' loads and actions. */

import { error } from '@sveltejs/kit';
import { today } from '../domain/dates';
import type { VehicleFile } from '../schemas/vehicle';
import type { DistanceUnit } from '../units';
import { getSettings } from './settings';
import { getVehicle, updateVehicle } from './vehicles';

/** The distance unit chosen in Settings, for reading forms. */
export async function distanceUnit(): Promise<DistanceUnit> {
	return (await getSettings()).units.distance;
}

/** The time zone "today" is worked out in: the container's TZ variable, or UTC. */
export function serverTimeZone(): string {
	return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** Today's date where the app runs. The container's TZ variable sets the time zone. */
export function todayHere(): string {
	return today();
}

export async function requireVehicle(slug: string): Promise<VehicleFile> {
	const file = await getVehicle(slug);
	if (!file) error(404, 'Vehicle not found');
	return file;
}

/** Changes a vehicle as one locked step; a missing vehicle becomes a 404. */
export async function changeVehicle<R>(
	slug: string,
	change: (file: VehicleFile) => R | Promise<R>
): Promise<R> {
	try {
		return await updateVehicle(slug, change);
	} catch (e) {
		if (e instanceof Error && e.message === 'Vehicle not found') error(404, 'Vehicle not found');
		throw e;
	}
}
