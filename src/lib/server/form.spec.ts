import { describe, expect, it } from 'vitest';
import { readForm } from './form';

function form(entries: [string, string][]): FormData {
	const data = new FormData();
	for (const [k, v] of entries) data.append(k, v);
	return data;
}

describe('readForm', () => {
	it('reads whole numbers with thousands separators', () => {
		const f = readForm(
			form([
				['km', '41,180'],
				['b', '41 180'],
				['c', '41.180']
			])
		);
		expect(f.whole('km', { label: 'km' })).toBe(41180);
		expect(f.whole('b', { label: 'km' })).toBe(41180);
		expect(f.whole('c', { label: 'km' })).toBe(41180);
		expect(f.ok()).toBe(true);
	});

	it('reads decimals with a comma or a point', () => {
		const f = readForm(
			form([
				['a', '48,80'],
				['b', '1,048.80'],
				['c', '48.8']
			])
		);
		expect(f.decimal('a', { label: 'cost' })).toBe(48.8);
		expect(f.decimal('b', { label: 'cost' })).toBe(1048.8);
		expect(f.decimal('c', { label: 'cost' })).toBe(48.8);
	});

	it('refuses a decimal in a whole-number field instead of reading it ten times too big', () => {
		const f = readForm(
			form([
				['a', '41180.5'],
				['b', '1,5'],
				['c', '1.250.000'],
				['d', '12,50']
			])
		);
		expect(f.whole('a', { label: 'the odometer' })).toBeUndefined();
		expect(f.whole('b', { label: 'the time interval' })).toBeUndefined();
		expect(f.whole('c', { label: 'km' })).toBe(1250000);
		expect(f.whole('d', { label: 'km' })).toBeUndefined();
		expect(f.errors.a).toBe('The odometer must be a whole number, without decimals');
		expect(f.errors.b).toBe('The time interval must be a whole number, without decimals');
	});

	it('reads amounts written the Spanish or the English way', () => {
		const f = readForm(
			form([
				['a', '1.250,50'],
				['b', '1,250.50'],
				['c', '1 250,50'],
				['d', '104,20'],
				['e', '0,5'],
				['f', '1.234.567,89'],
				['g', '29']
			])
		);
		expect(f.money('a', { label: 'the amount' })).toBe(1250.5);
		expect(f.money('b', { label: 'the amount' })).toBe(1250.5);
		expect(f.money('c', { label: 'the amount' })).toBe(1250.5);
		expect(f.money('d', { label: 'the amount' })).toBe(104.2);
		expect(f.money('e', { label: 'the amount' })).toBe(0.5);
		expect(f.money('f', { label: 'the amount' })).toBe(1234567.89);
		expect(f.money('g', { label: 'the amount' })).toBe(29);
		expect(f.ok()).toBe(true);
	});

	it('asks about an amount that could be thousands or decimals, and rounds to cents', () => {
		const f = readForm(
			form([
				['a', '1.250'],
				['b', '1,234'],
				['c', '12.345'],
				['d', '0.125'],
				['e', '1.2.3'],
				['f', '1,250.50.1']
			])
		);
		expect(f.money('a', { label: 'the amount' })).toBeUndefined();
		expect(f.errors.a).toBe('Is that 1250? Write it as 1250, or with two decimals, such as 1,25');
		expect(f.money('b', { label: 'the amount' })).toBeUndefined();
		expect(f.money('c', { label: 'the amount' })).toBeUndefined();
		expect(f.money('d', { label: 'the amount' })).toBe(0.13);
		expect(f.money('e', { label: 'the amount' })).toBeUndefined();
		expect(f.money('f', { label: 'the amount' })).toBeUndefined();
	});

	it('reads three decimals as decimals outside money', () => {
		const f = readForm(form([['volts', '12.650']]));
		expect(f.decimal('volts', { label: 'the voltage' })).toBe(12.65);
	});

	it('collects a message per unusable field', () => {
		const f = readForm(
			form([
				['km', 'abc'],
				['date', '2027-02-30'],
				['name', '']
			])
		);
		expect(f.whole('km', { label: 'the odometer' })).toBeUndefined();
		expect(f.date('date', { label: 'the date' })).toBeUndefined();
		expect(f.text('name', { label: 'a name', required: true, max: 10 })).toBeUndefined();
		expect(f.whole('missing', { label: 'km' })).toBeUndefined();
		expect(f.errors).toEqual({
			km: 'The odometer must be a whole number',
			date: 'The date must be a date like 2027-03-14',
			name: 'Enter a name'
		});
	});

	it('checks limits and lengths', () => {
		const f = readForm(
			form([
				['n', '5'],
				['t', 'too long']
			])
		);
		expect(f.whole('n', { label: 'months', min: 6 })).toBeUndefined();
		expect(f.text('t', { label: 'a name', max: 3 })).toBeUndefined();
		expect(Object.keys(f.errors)).toEqual(['n', 't']);
	});

	it('reads choices, checkboxes and repeated fields', () => {
		const f = readForm(
			form([
				['type', 'car'],
				['diy', 'on'],
				['task', 'a'],
				['task', 'b']
			])
		);
		expect(f.choice('type', ['motorcycle', 'car'] as const, 'motorcycle')).toBe('car');
		expect(f.choice('nope', ['motorcycle', 'car'] as const, 'motorcycle')).toBe('motorcycle');
		expect(f.bool('diy')).toBe(true);
		expect(f.bool('other')).toBe(false);
		expect(f.all('task')).toEqual(['a', 'b']);
	});

	it('applies a km maximum after converting from miles', () => {
		const f = readForm(
			form([
				['a', '6,213,711'],
				['b', '6,213,712']
			]),
			{ distance: 'mi' }
		);
		expect(f.km('a', { label: 'the odometer', max: 10_000_000 })).toBeLessThanOrEqual(10_000_000);
		expect(f.km('b', { label: 'the odometer', max: 10_000_000 })).toBeUndefined();
		expect(f.errors.b).toMatch(/at most 6213711/);
	});
});
