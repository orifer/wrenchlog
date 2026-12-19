import { describe, expect, it } from 'vitest';
import {
	formatDate,
	formatDays,
	formatKm,
	formatMoney,
	formatMonth,
	formatEveryMonths,
	formatMonths,
	formatMonthly,
	formatWhen
} from './format';

describe('format', () => {
	it('groups thousands in km', () => {
		expect(formatKm(41109)).toBe('41,109');
		expect(formatKm(181.6)).toBe('182');
	});

	it('shows the average as km per month, rounded', () => {
		expect(formatMonthly(4.9)).toBe('150'); // 149.1
		expect(formatMonthly(0.26)).toBe('8');
		expect(formatMonthly(40)).toBe('1,200'); // 1217.5
		expect(formatMonthly(0)).toBe('0');
	});

	it('formats dates without shifting the day', () => {
		expect(formatDate('2027-04-13')).toBe('13 Apr 2027');
		expect(formatMonth('2027-06-30')).toBe('Jun 2027');
	});

	it('rounds lengths of time for reading', () => {
		expect(formatDays(0)).toBe('today');
		expect(formatDays(1)).toBe('1 day');
		expect(formatDays(-12)).toBe('12 days');
		expect(formatDays(122)).toBe('4 mo');
		expect(formatDays(800)).toBe('2 yr 2 mo');
		expect(formatDays(731)).toBe('2 yr');
	});

	it('says roughly when a date comes', () => {
		expect(formatWhen('2027-06-01', '2027-06-01')).toBe('today');
		expect(formatWhen('2027-06-02', '2027-06-01')).toBe('tomorrow');
		expect(formatWhen('2027-07-05', '2027-06-01')).toBe('in 34 days');
		expect(formatWhen('2028-01-10', '2027-06-01')).toBe('Jan 2028');
	});

	it('names intervals in months or years', () => {
		expect(formatMonths(12)).toBe('1 year');
		expect(formatMonths(24)).toBe('2 years');
		expect(formatMonths(18)).toBe('18 months');
		expect(formatMonths(1)).toBe('1 month');
		expect(formatEveryMonths(12)).toBe('year');
		expect(formatEveryMonths(1)).toBe('month');
		expect(formatEveryMonths(6)).toBe('6 months');
	});

	it('formats money in the chosen currency', () => {
		expect(formatMoney(48.8, 'EUR')).toBe('€48.80');
		expect(formatMoney(5, 'XYZ1')).toBe('5.00 XYZ1');
	});
});
