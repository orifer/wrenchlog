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
});
