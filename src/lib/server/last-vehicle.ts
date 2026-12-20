import type { Cookies } from '@sveltejs/kit';
import type { VehicleFile } from '../schemas/vehicle';
import { isHttps } from './request-origin';
import { LAST_VEHICLE_COOKIE, LAST_VEHICLE_MAX_AGE } from '../last-vehicle';
import { getVehicle } from './vehicles';

export { LAST_VEHICLE_COOKIE };

/** Where each home-screen shortcut goes on the last vehicle. */
export const SHORTCUTS = { km: 'km', log: 'log' } as const;
export type Shortcut = keyof typeof SHORTCUTS;

export function rememberVehicle(
	cookies: Cookies,
	request: Request,
	slug: string,
	file: VehicleFile
): void {
	if (file.vehicle.status === 'archived') return;
	// Not httpOnly: the page sets it too once a vehicle is shown (#lib/last-vehicle.ts),
	// and it holds only the slug. Set on every full page load, which also replaces the
	// httpOnly cookie the first version of the shortcuts left.
	cookies.set(LAST_VEHICLE_COOKIE, slug, {
		path: '/',
		httpOnly: false,
		secure: isHttps(request),
		sameSite: 'lax',
		maxAge: LAST_VEHICLE_MAX_AGE
	});
}

/**
 * The page a shortcut opens: the last vehicle's, or the garage when there is
 * none, or it was deleted or archived since.
 */
export async function shortcutTarget(cookies: Cookies, shortcut: Shortcut): Promise<string> {
	const slug = cookies.get(LAST_VEHICLE_COOKIE);
	const file = slug ? await getVehicle(slug) : undefined;
	if (!slug || !file || file.vehicle.status === 'archived') return '/garage';
	return `/v/${slug}/${SHORTCUTS[shortcut]}`;
}
