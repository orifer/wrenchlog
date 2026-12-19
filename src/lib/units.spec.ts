import { describe, expect, it } from 'vitest';
import { formatDistance, formatMonthly } from './format';
import { readForm } from './server/form';
import { statusLine } from './status';
import { convertValue, DEFAULT_UNITS, distanceInput, fromDistance, toDistance } from './units';

describe('distance units', () => {
	it('round-trip typical miles through stored km', () => {
		for (const miles of [
			1, 300, 500, 600, 1000, 3000, 4000, 6000, 12_000, 24_000, 99_999, 250_000
		]) {
			const km = fromDistance(miles, 'mi');
			expect(Number.isInteger(km)).toBe(true);
			expect(distanceInput(km, 'mi')).toBe(String(miles));
		}
	});

	it('leave km alone', () => {
		expect(fromDistance(6000, 'km')).toBe(6000);
		expect(toDistance(6000, 'km')).toBe(6000);
		expect(distanceInput(undefined, 'mi')).toBe('');
	});

	it('format in the chosen unit', () => {
		expect(formatDistance(9656, 'mi')).toBe('6,000 mi');
		expect(formatDistance(9656)).toBe('9,656 km');
		expect(formatMonthly(10, 'mi')).toBe('190');
	});

	it('word status lines in the chosen unit', () => {
		const s = { status: 'soon', remainingKm: 322, comesFirst: 'km' } as Parameters<
			typeof statusLine
		>[0];
		expect(statusLine(s, '2027-01-01', 'mi')).toBe('Due in 200 mi');
		expect(statusLine(s, '2027-01-01')).toBe('Due in 322 km');
	});

	it('are read from forms and stored as km', () => {
		const data = new FormData();
		data.set('km', '6,000');
		expect(readForm(data, { distance: 'mi' }).km('km', { label: 'x' })).toBe(9656);
		expect(readForm(data).km('km', { label: 'x' })).toBe(6000);
	});
});

describe('notebook values in other units', () => {
	const imperial = { distance: 'mi', pressure: 'psi', torque: 'lb-ft' } as const;

	it('convert torque and pressure, ranges included', () => {
		expect(convertValue('110', 'Nm', imperial)).toBe('81 lb-ft');
		expect(convertValue('2.3–2.5', 'bar', imperial)).toBe('33–36 psi');
		expect(convertValue('36', 'psi', DEFAULT_UNITS)).toBe('2.48 bar');
		expect(convertValue('30', 'ft-lb', DEFAULT_UNITS)).toBe('41 Nm');
		// Small torques keep a decimal.
		expect(convertValue('1.5', 'Nm', imperial)).toBe('1.1 lb-ft');
		expect(convertValue('0.5', 'Nm', imperial)).toBe('0.4 lb-ft');
		expect(convertValue('5', 'lb-ft', DEFAULT_UNITS)).toBe('6.8 Nm');
	});

	it('leave values in the chosen unit, other units and text alone', () => {
		expect(convertValue('110', 'Nm', DEFAULT_UNITS)).toBeUndefined();
		expect(convertValue('0.10', 'mm', imperial)).toBeUndefined();
		expect(convertValue('hand tight', 'Nm', imperial)).toBeUndefined();
	});
});
