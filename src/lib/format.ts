/**
 * Display formats for numbers and dates. One fixed locale for the words, so
 * the server and the browser render the same text; the separators and the
 * order of a date follow the format setting (see setFormat).
 */

import { daysBetween, DAYS_PER_MONTH } from './domain/dates.js';
import { toDistance, type DistanceUnit } from './units.js';

/** How numbers are written: 41,250.5 · 41.250,5 · 41 250,5. */
export const NUMBER_STYLES = ['comma-dot', 'dot-comma', 'space-comma'] as const;
export type NumberStyle = (typeof NUMBER_STYLES)[number];
/** How dates are written: 19 Dec 2026 · Dec 19, 2026 · 19/12/2026 · 12/19/2026 · 2026-12-19. */
export const DATE_STYLES = ['day-month', 'month-day', 'dmy', 'mdy', 'iso'] as const;
export type DateStyle = (typeof DATE_STYLES)[number];
export type Format = { numbers: NumberStyle; dates: DateStyle };
export const DEFAULT_FORMAT: Format = { numbers: 'comma-dot', dates: 'day-month' };

const SEPARATORS: Record<NumberStyle, { group: string; decimal: string }> = {
	'comma-dot': { group: ',', decimal: '.' },
	'dot-comma': { group: '.', decimal: ',' },
	// A no-break space, so a number never wraps in two.
	'space-comma': { group: '\u00a0', decimal: ',' }
};

let current: Format = { ...DEFAULT_FORMAT };

/**
 * Sets the format every function here uses. The app has one set of settings,
 * so the server sets it whenever it reads them and the browser from the root
 * layout.
 */
export function setFormat(format: Format | undefined): void {
	current = { ...(format ?? DEFAULT_FORMAT) };
}

export function currentFormat(): Format {
	return { ...current };
}

const LOCALE = 'en-GB';
const numberFormats = new Map<string, Intl.NumberFormat>();

function separated(parts: Intl.NumberFormatPart[]): string {
	const { group, decimal } = SEPARATORS[current.numbers];
	return parts
		.map((p) => (p.type === 'group' ? group : p.type === 'decimal' ? decimal : p.value))
		.join('');
}

/**
 * A number with thousands separated and `decimals` decimals, or up to `upTo`:
 * 1250.5 → "1,250.50".
 */
export function formatNumber(value: number, decimals = 0, upTo = decimals): string {
	const key = `${decimals}-${upTo}`;
	let f = numberFormats.get(key);
	if (!f) {
		f = new Intl.NumberFormat(LOCALE, {
			minimumFractionDigits: decimals,
			maximumFractionDigits: upTo
		});
		numberFormats.set(key, f);
	}
	return separated(f.formatToParts(value));
}

/** A number for a form field: no thousands separators, the chosen decimal mark: "12.50", "12,50". */
export function formatInput(value: number, decimals: number): string {
	const text = value.toFixed(decimals);
	return SEPARATORS[current.numbers].decimal === ',' ? text.replace('.', ',') : text;
}

/** A stored km value as a number in the distance unit: 41109 → "41,109" (or "25,544" mi). */
export function formatKm(km: number, unit: DistanceUnit = 'km'): string {
	return formatNumber(Math.round(toDistance(km, unit)));
}

/** A km value with its unit: "41,109 km", "25,544 mi". */
export function formatDistance(km: number, unit: DistanceUnit = 'km'): string {
	return `${formatKm(km, unit)} ${unit}`;
}

/** An average km per day as distance per month, rounded: "150", "1,200", "8". */
export function formatMonthly(kmPerDay: number, unit: DistanceUnit = 'km'): string {
	const monthly = toDistance(kmPerDay, unit) * DAYS_PER_MONTH;
	const step = monthly >= 1000 ? 50 : monthly >= 100 ? 10 : 1;
	return formatNumber(Math.round(monthly / step) * step);
}

// The month words of the en-GB locale, fixed here so every browser shows the same.
const MONTHS = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'May',
	'Jun',
	'Jul',
	'Aug',
	'Sept',
	'Oct',
	'Nov',
	'Dec'
];

function parts(iso: string) {
	const [y, m, d] = iso.slice(0, 10).split('-');
	return {
		y: String(Number(y)),
		mm: m,
		dd: d,
		month: MONTHS[Number(m) - 1],
		day: String(Number(d))
	};
}

/** "2026-04-13" → "13 Apr 2026" (or "Apr 13, 2026", "13/04/2026", "04/13/2026", "2026-04-13"). */
export function formatDate(iso: string): string {
	return formatDateAs(iso, current.dates);
}

/** A date in a given style, e.g. to show the choices. */
export function formatDateAs(iso: string, style: DateStyle): string {
	const { y, mm, dd, month, day } = parts(iso);
	switch (style) {
		case 'month-day':
			return `${month} ${day}, ${y}`;
		case 'dmy':
			return `${dd}/${mm}/${y}`;
		case 'mdy':
			return `${mm}/${dd}/${y}`;
		case 'iso':
			return `${y}-${mm}-${dd}`;
		default:
			return `${day} ${month} ${y}`;
	}
}

/** "2027-06-02" → "Jun 2027" (or "06/2027", "2027-06"). */
export function formatMonth(iso: string): string {
	const { y, mm, month } = parts(iso);
	switch (current.dates) {
		case 'dmy':
		case 'mdy':
			return `${mm}/${y}`;
		case 'iso':
			return `${y}-${mm}`;
		default:
			return `${month} ${y}`;
	}
}

/** A length of time in days, rounded for reading: "12 days", "4 mo", "2 yr 3 mo". */
export function formatDays(days: number): string {
	const d = Math.abs(Math.round(days));
	if (d < 1) return 'today';
	if (d === 1) return '1 day';
	if (d < 60) return `${d} days`;
	const months = Math.round(d / DAYS_PER_MONTH);
	if (months < 24) return `${months} mo`;
	const years = Math.floor(months / 12);
	const rest = months % 12;
	return rest ? `${years} yr ${rest} mo` : `${years} yr`;
}

/** Roughly when a date comes: "today", "in 34 days", "Jun 2027". */
export function formatWhen(iso: string, today: string): string {
	const days = daysBetween(today, iso);
	if (days === 0) return 'today';
	if (days > 0 && days < 60) return days === 1 ? 'tomorrow' : `in ${days} days`;
	return formatMonth(iso);
}

/** An interval in months: "Every 6 months", "Every 2 years". */
export function formatMonths(months: number): string {
	if (months % 12 === 0) {
		const years = months / 12;
		return years === 1 ? '1 year' : `${years} years`;
	}
	return months === 1 ? '1 month' : `${months} months`;
}

/** An interval in months after "Every": "year", "month", "2 years", "18 months". */
export function formatEveryMonths(months: number): string {
	if (months === 12) return 'year';
	if (months === 1) return 'month';
	return formatMonths(months);
}

export function formatMoney(value: number, currency: string): string {
	try {
		return separated(
			new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).formatToParts(value)
		);
	} catch {
		return `${formatNumber(value, 2)} ${currency}`;
	}
}
