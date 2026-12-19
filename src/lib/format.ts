/**
 * Display formats for numbers and dates. One fixed locale, so the server and
 * the browser render the same text.
 */

import { daysBetween, DAYS_PER_MONTH } from './domain/dates.js';
import { toDistance, type DistanceUnit } from './units.js';

const LOCALE = 'en-GB';
const integer = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

/** A stored km value as a number in the distance unit: 41109 → "41,109" (or "25,544" mi). */
export function formatKm(km: number, unit: DistanceUnit = 'km'): string {
	return integer.format(Math.round(toDistance(km, unit)));
}

/** A km value with its unit: "41,109 km", "25,544 mi". */
export function formatDistance(km: number, unit: DistanceUnit = 'km'): string {
	return `${formatKm(km, unit)} ${unit}`;
}

/** An average km per day as distance per month, rounded: "150", "1,200", "8". */
export function formatMonthly(kmPerDay: number, unit: DistanceUnit = 'km'): string {
	const monthly = toDistance(kmPerDay, unit) * DAYS_PER_MONTH;
	const step = monthly >= 1000 ? 50 : monthly >= 100 ? 10 : 1;
	return integer.format(Math.round(monthly / step) * step);
}

function utc(iso: string): Date {
	return new Date(`${iso}T00:00:00Z`);
}

const dayMonthYear = new Intl.DateTimeFormat(LOCALE, {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
	timeZone: 'UTC'
});
const monthYear = new Intl.DateTimeFormat(LOCALE, {
	month: 'short',
	year: 'numeric',
	timeZone: 'UTC'
});

/** "2026-04-13" → "13 Apr 2026". */
export function formatDate(iso: string): string {
	return dayMonthYear.format(utc(iso));
}

/** "2027-06-02" → "Jun 2027". */
export function formatMonth(iso: string): string {
	return monthYear.format(utc(iso));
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
		return new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).format(value);
	} catch {
		return `${value.toFixed(2)} ${currency}`;
	}
}
