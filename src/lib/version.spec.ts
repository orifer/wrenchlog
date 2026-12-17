import { describe, expect, it } from 'vitest';
import { parseCalendarVersion, versionMonth } from './version';

describe('parseCalendarVersion', () => {
	it('reads year, month and release number', () => {
		expect(parseCalendarVersion('2027.1.0')).toEqual({ year: 2027, month: 1, patch: 0 });
		expect(parseCalendarVersion('2027.12.3')).toEqual({ year: 2027, month: 12, patch: 3 });
	});

	it('rejects leading zeros, bad months and other formats', () => {
		for (const bad of ['2027.01.0', '2027.13.0', '2027.0.0', '2027.1', 'v2027.1.0', 'dev', '']) {
			expect(parseCalendarVersion(bad)).toBeNull();
		}
	});
});

describe('versionMonth', () => {
	it('names the month of the release', () => {
		expect(versionMonth('2027.1.0')).toBe('January 2027');
		expect(versionMonth('2028.10.2')).toBe('October 2028');
	});

	it('is null for development builds', () => {
		expect(versionMonth('dev')).toBeNull();
	});
});
