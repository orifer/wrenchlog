/** The cookie with the vehicle this device opened last, for the home-screen shortcuts. */
export const LAST_VEHICLE_COOKIE = 'wl-last-vehicle';
export const LAST_VEHICLE_MAX_AGE = 60 * 60 * 24 * 365;

/** Remembers a vehicle once its page is shown in the browser. */
export function rememberShown(slug: string): void {
	const secure = location.protocol === 'https:' ? '; secure' : '';
	document.cookie = `${LAST_VEHICLE_COOKIE}=${encodeURIComponent(slug)}; path=/; max-age=${LAST_VEHICLE_MAX_AGE}; samesite=lax${secure}`;
}
