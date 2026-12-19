/** Reads the job card (log or edit a service record). */

import type { ServiceRecord, VehicleFile } from '../schemas/vehicle';
import type { DistanceUnit } from '../units';
import type { readForm } from './form';
import { kmProblem } from './km-check';

type Form = ReturnType<typeof readForm>;

export type ServiceFields = Omit<ServiceRecord, 'id'>;

/** Checks the fields that don't need the stored vehicle. */
export function readServiceFields(f: Form, today: string): ServiceFields {
	const date = f.date('date', { label: 'the date', required: true });
	if (date && date > today) f.fail('date', "The date can't be in the future");
	const who = f.choice('who', ['diy', 'shop', ''] as const, '');
	const fields: ServiceFields = {
		date: date ?? today,
		dateEstimated: f.bool('dateEstimated'),
		km: f.km('km', { label: 'the odometer', max: 10_000_000 }),
		taskIds: [...new Set(f.all('task'))],
		title: f.text('title', { label: 'the title', max: 160 }) ?? '',
		notes: f.text('notes', { label: 'notes', max: 5000 }) ?? '',
		cost: f.decimal('cost', { label: 'the cost', max: 10_000_000 }),
		diy: who === '' ? undefined : who === 'diy',
		vendor: who === 'shop' ? f.text('vendor', { label: 'the workshop', max: 120 }) : undefined
	};
	if (fields.taskIds.length === 0 && !fields.title) {
		f.fail('task', 'Tick at least one task, or give the job a title');
	}
	return fields;
}

/** Checks the fields against the stored vehicle. Returns field errors, empty when fine. */
export function checkServiceAgainst(
	file: VehicleFile,
	fields: ServiceFields,
	except?: string,
	unit: DistanceUnit = 'km'
): Record<string, string> {
	const errors: Record<string, string> = {};
	const known = new Set(file.tasks.map((t) => t.id));
	fields.taskIds = fields.taskIds.filter((id) => known.has(id));
	if (fields.taskIds.length === 0 && !fields.title) {
		errors.task = 'Tick at least one task, or give the job a title';
	}
	if (fields.km !== undefined) {
		const problem = kmProblem(file, fields.date, fields.km, except, unit);
		if (problem) errors.km = problem;
	} else {
		// Without it, a km-based task would keep counting from its previous km.
		const byKm = file.tasks.find((t) => fields.taskIds.includes(t.id) && t.intervalKm);
		if (byKm) errors.km = `Enter the odometer: “${byKm.name}” is due by distance`;
	}
	return errors;
}
