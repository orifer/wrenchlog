import { describe, expect, it } from 'vitest';
import type { TaskSchedule } from './domain/schedule';
import { overdueBy, statusLine } from './status';

const TODAY = '2027-06-01';
const base: TaskSchedule = { status: 'ok', lastDone: {} };

describe('statusLine', () => {
	it('says how far past due, by the limit that was passed', () => {
		const s = { ...base, status: 'overdue' as const, remainingKm: -834, remainingDays: 40 };
		expect(statusLine(s, TODAY)).toBe('Overdue by 834 km');
		expect(overdueBy(s)).toBe('+834 km');
		const t = { ...base, status: 'overdue' as const, remainingKm: 300, remainingDays: -183 };
		expect(statusLine(t, TODAY)).toBe('Overdue by 6 mo');
		expect(overdueBy(t)).toBe('+6 mo');
	});

	it('talks about the limit that comes first', () => {
		const s: TaskSchedule = {
			...base,
			status: 'soon',
			remainingKm: 181,
			remainingDays: 120,
			nextDate: '2027-09-29',
			comesFirst: 'km'
		};
		expect(statusLine(s, TODAY)).toBe('Due in 181 km');
		expect(
			statusLine({ ...s, comesFirst: 'time', remainingDays: 20, nextDate: '2027-06-21' }, TODAY)
		).toBe('Due in 20 days');
		expect(statusLine({ ...base, remainingDays: 400, nextDate: '2028-07-05' }, TODAY)).toBe(
			'Jul 2028'
		);
		expect(statusLine({ ...base, remainingKm: 2000 }, TODAY)).toBe('In 2,000 km');
	});

	it('names the states without a due point', () => {
		expect(statusLine({ ...base, status: 'unknown' }, TODAY)).toBe('Last time not known');
		expect(statusLine({ ...base, status: 'unscheduled' }, TODAY)).toBe('No interval set');
		expect(statusLine({ ...base, status: 'inactive' }, TODAY)).toBe('Paused');
	});
});
