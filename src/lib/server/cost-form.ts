/** Reading the cost form, shared by adding and editing a cost. */

import { COST_RECURRENCES, REMIND_DAYS, type Cost } from '../schemas/vehicle';
import type { readForm } from './form';
import { formatInput } from '../format.js';

type Form = ReturnType<typeof readForm>;
export type CostFields = Omit<Cost, 'id'>;

/** The cost's fields, or undefined when something needs fixing (recorded on the form). */
export function readCostFields(f: Form): CostFields | undefined {
	const title = f.text('title', { label: 'what it was', max: 120 }) ?? '';
	const typed = f.text('categoryOther', { label: 'the category', max: 40 });
	const picked = f.text('category', { label: 'the category', max: 40 });
	const category = typed ?? (picked && picked !== 'other' ? picked : undefined);
	if (!category && !f.errors.categoryOther) f.fail('categoryOther', 'Pick a category or type one');
	const amount = f.money('amount', { label: 'the amount', required: true, max: 10_000_000 });
	const date = f.date('date', { label: 'the date', required: true });
	const recurrence = f.choice('recurrence', COST_RECURRENCES, 'once');
	const endDate = recurrence === 'once' ? undefined : f.date('endDate', { label: 'the end date' });
	if (date && endDate && endDate < date) f.fail('endDate', "It can't end before it starts");
	const vendor = f.text('vendor', { label: 'who it was paid to', max: 120 });
	const notes = f.text('notes', { label: 'the notes', max: 5000 }) ?? '';
	const remind = f.choice('remindDays', ['', ...REMIND_DAYS.map(String)], '');
	const remindDays = remind ? Number(remind) : undefined;
	if (!f.ok() || !category || amount === undefined || !date) return undefined;
	return { title, category, amount, date, recurrence, endDate, vendor, notes, remindDays };
}

/** A cost as form values, to fill the edit form. */
export function costValues(cost: Cost): Record<string, string> {
	return {
		title: cost.title,
		category: cost.category,
		amount: formatInput(cost.amount, 2),
		date: cost.date,
		recurrence: cost.recurrence,
		endDate: cost.endDate ?? '',
		vendor: cost.vendor ?? '',
		notes: cost.notes,
		remindDays: cost.remindDays ? String(cost.remindDays) : ''
	};
}
