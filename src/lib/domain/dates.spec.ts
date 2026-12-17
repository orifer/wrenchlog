import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, isIsoDate, maxDate, today } from './dates';

describe('isIsoDate', () => {
	it('accepts real calendar dates only', () => {
		expect(isIsoDate('2027-02-28')).toBe(true);
		expect(isIsoDate('2028-02-29')).toBe(true);
		expect(isIsoDate('2027-02-29')).toBe(false);
		expect(isIsoDate('2027-13-01')).toBe(false);
		expect(isIsoDate('15/11/2019')).toBe(false);
		expect(isIsoDate('')).toBe(false);
	});
});

describe('addMonths', () => {
	it('adds calendar months', () => {
		expect(addMonths('2027-03-14', 1)).toBe('2027-04-14');
		expect(addMonths('2027-11-30', 3)).toBe('2028-02-29');
		expect(addMonths('2027-05-10', 24)).toBe('2029-05-10');
	});

	it('clamps to the end of shorter months', () => {
		expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
		expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
		expect(addMonths('2027-08-31', 1)).toBe('2027-09-30');
	});
});

describe('days', () => {
	it('counts days across years and DST changes', () => {
		expect(daysBetween('2027-03-01', '2027-04-01')).toBe(31);
		expect(daysBetween('2027-12-31', '2028-01-01')).toBe(1);
		expect(daysBetween('2027-04-01', '2027-03-01')).toBe(-31);
		expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
	});

	it('finds the latest date, ignoring missing ones', () => {
		expect(maxDate([undefined, '2027-01-02', null, '2026-12-31'])).toBe('2027-01-02');
		expect(maxDate([])).toBeUndefined();
	});

	it('reads today in a time zone', () => {
		const now = new Date('2027-01-01T23:30:00Z');
		expect(today('UTC', now)).toBe('2027-01-01');
		expect(today('Europe/Madrid', now)).toBe('2027-01-02');
	});
});
