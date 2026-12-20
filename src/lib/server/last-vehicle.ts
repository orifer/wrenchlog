import type { Cookies } from '@sveltejs/kit';
import type { VehicleFile } from '../schemas/vehicle';
import { isHttps } from './request-origin';
import { getVehicle } from './vehicles';

/** The vehicle this device opened last, for the home-screen shortcuts. */
export const LAST_VEHICLE_COOKIE = 'wl-last-vehicle';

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
	if (cookies.get(LAST_VEHICLE_COOKIE) === slug) return;
	cookies.set(LAST_VEHICLE_COOKIE, slug, {
		path: '/',
		httpOnly: true,
		secure: isHttps(request),
		sameSite: 'lax',
		maxAge: 60 * 60 * 24 * 365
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
