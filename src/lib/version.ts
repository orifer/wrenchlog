/**
 * App version. Releases use calendar versions: YEAR.MONTH.N, e.g. 2027.1.0 is
 * the first release of January 2027. The release build sets APP_VERSION from
 * the git tag; local builds show "dev".
 */

const MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

const CALVER = /^(\d{4})\.([1-9]|1[0-2])\.(0|[1-9]\d*)$/;

export interface CalendarVersion {
	year: number;
	month: number;
	patch: number;
}

export function parseCalendarVersion(version: string): CalendarVersion | null {
	const match = CALVER.exec(version);
	if (!match) return null;
	return { year: Number(match[1]), month: Number(match[2]), patch: Number(match[3]) };
}

/** "2027.1.0" → "January 2027". Null for "dev" or anything that isn't a calendar version. */
export function versionMonth(version: string): string | null {
	const parsed = parseCalendarVersion(version);
	return parsed ? `${MONTHS[parsed.month - 1]} ${parsed.year}` : null;
}

export const APP_VERSION: string = __APP_VERSION__;

export const RELEASE_NOTES_URL =
	APP_VERSION === 'dev'
		? 'https://github.com/orifer/wrenchlog/releases'
		: `https://github.com/orifer/wrenchlog/releases/tag/v${APP_VERSION}`;
