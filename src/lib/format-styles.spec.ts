import { afterEach, describe, expect, it } from 'vitest';
import {
	DATE_STYLES,
	formatDate,
	formatInput,
	formatKm,
	formatMoney,
	formatMonth,
	formatNumber,
	NUMBER_STYLES,
	setFormat
} from './format';
import { readForm } from './server/form';

afterEach(() => setFormat(undefined));

const form = (entries: Record<string, string>) => {
	const f = new FormData();
	for (const [k, v] of Object.entries(entries)) f.set(k, v);
	return f;
};

describe('the default format', () => {
	it('writes every date as the en-GB locale did', () => {
		const day = new Intl.DateTimeFormat('en-GB', {
			day: 'numeric',
			month: 'short',
			year: 'numeric',
			timeZone: 'UTC'
		});
		const month = new Intl.DateTimeFormat('en-GB', {
			month: 'short',
			year: 'numeric',
			timeZone: 'UTC'
		});
		for (let t = Date.UTC(2020, 0, 1); t < Date.UTC(2031, 0, 1); t += 86_400_000) {
			const iso = new Date(t).toISOString().slice(0, 10);
			const date = new Date(t);
			expect(formatDate(iso)).toBe(day.format(date));
			expect(formatMonth(iso)).toBe(month.format(date));
		}
	});

	it('writes numbers and money as before', () => {
		expect(formatKm(41250)).toBe('41,250');
		expect(formatNumber(1250.5, 2)).toBe('1,250.50');
		expect(formatMoney(1250.5, 'EUR')).toBe('€1,250.50');
		expect(formatMoney(-5, 'GBP')).toBe('-£5.00');
		expect(formatInput(1250.5, 2)).toBe('1250.50');
	});
});

describe('other formats', () => {
	it('writes dates in each order, the words in English', () => {
		const shown = DATE_STYLES.map((dates) => {
			setFormat({ numbers: 'comma-dot', dates });
			return [formatDate('2026-09-05'), formatMonth('2026-09-05')];
		});
		expect(shown).toEqual([
			['5 Sept 2026', 'Sept 2026'],
			['Sept 5, 2026', 'Sept 2026'],
			['05/09/2026', '09/2026'],
			['09/05/2026', '09/2026'],
			['2026-09-05', '2026-09']
		]);
	});

	it('writes numbers with the chosen separators', () => {
		setFormat({ numbers: 'dot-comma', dates: 'day-month' });
		expect(formatKm(41250)).toBe('41.250');
		expect(formatNumber(12.4, 1)).toBe('12,4');
		expect(formatMoney(1250.5, 'EUR')).toBe('€1.250,50');
		expect(formatInput(1250.5, 2)).toBe('1250,50');
		setFormat({ numbers: 'space-comma', dates: 'day-month' });
		expect(formatKm(41250)).toBe('41\u00a0250');
		expect(formatMoney(1250.5, 'USD')).toBe('US$1\u00a0250,50');
	});

	it('reads back what it writes, in every number format', () => {
		for (const numbers of NUMBER_STYLES) {
			setFormat({ numbers, dates: 'day-month' });
			for (const [km, amount] of [
				[41250, 1250.5],
				[999, 0.5],
				[1_234_567, 104.2],
				[0, 12_500]
			]) {
				const r = readForm(
					form({
						km: formatKm(km),
						amount: formatInput(amount, 2),
						volts: formatNumber(12.65, 2),
						shown: formatNumber(amount, 2)
					})
				);
				expect(r.km('km', { label: 'the odometer' })).toBe(km);
				expect(r.money('amount', { label: 'the amount' })).toBe(amount);
				expect(r.decimal('volts', { label: 'the voltage' })).toBe(12.65);
				expect(r.money('shown', { label: 'the amount' })).toBe(amount);
				expect(r.errors).toEqual({});
			}
		}
	});
});
