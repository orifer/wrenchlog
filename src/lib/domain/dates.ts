/**
 * Calendar dates are stored as "YYYY-MM-DD" strings: a day, not a moment.
 * All arithmetic is done in UTC so time zones and daylight saving never shift a day.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export function isIsoDate(value: string): boolean {
	const match = ISO_DATE.exec(value);
	if (!match) return false;
	const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
	const date = new Date(Date.UTC(y, m - 1, d));
	return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function toUtc(date: string): number {
	const match = ISO_DATE.exec(date);
	if (!match) throw new Error(`Not a calendar date: ${date}`);
	return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function fromUtc(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

/** Today in the given time zone (the container's TZ by default). */
export function today(timeZone?: string, now: Date = new Date()): string {
	// en-CA formats as YYYY-MM-DD.
	return new Intl.DateTimeFormat('en-CA', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(now);
}

export function addDays(date: string, days: number): string {
	return fromUtc(toUtc(date) + Math.round(days) * DAY_MS);
}

/** Adds calendar months, clamping to the end of the month: 31 Jan + 1 month = 28/29 Feb. */
export function addMonths(date: string, months: number): string {
	const ms = toUtc(date);
	const d = new Date(ms);
	const year = d.getUTCFullYear();
	const month = d.getUTCMonth() + months;
	const day = d.getUTCDate();
	const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
	return fromUtc(Date.UTC(year, month, Math.min(day, lastDay)));
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
	return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

export function compareDates(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

export function maxDate(dates: (string | undefined | null)[]): string | undefined {
	let best: string | undefined;
	for (const date of dates) {
		if (date && (!best || date > best)) best = date;
	}
	return best;
}

/** Average length of a month in days, for converting month intervals. */
export const DAYS_PER_MONTH = 30.4375;

/**
 * True for a date after tomorrow. A day of slack: just after midnight, a
 * device east or west of the server's time zone can already be on another day.
 */
export function inTheFuture(date: string, today: string): boolean {
	return date > addDays(today, 1);
}
