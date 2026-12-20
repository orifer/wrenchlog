/** Reading the tyre and battery forms, shared by adding and editing. */

import { inTheFuture } from '../domain/dates';
import { ALL_TYRE_POSITIONS, dotDate, tyrePositions } from '../domain/components';
import { BATTERY_KINDS, type Battery, type Tyre, type VehicleType } from '../schemas/vehicle';
import { distanceInput, type DistanceUnit } from '../units';
import type { readForm } from './form';

type Form = ReturnType<typeof readForm>;
export type TyreFields = Omit<Tyre, 'id' | 'tread'>;
export type BatteryFields = Omit<Battery, 'id' | 'readings'>;

/** The four digits after DOT, from the whole code or just them; problems recorded on the form. */
function readDot(f: Form, name: string, today: string): string | undefined {
	const raw = f.text(name, { label: 'the DOT code', max: 20 })?.replace(/\s/g, '');
	if (!raw) return undefined;
	// The last four digits, in case the whole code was typed.
	const digits = /(\d{4})$/.exec(raw)?.[1];
	const week = digits ? Number(digits.slice(0, 2)) : 0;
	if (!digits || week < 1 || week > 53)
		f.fail(name, 'Use the four digits after DOT: week then year, e.g. 2423');
	else if (inTheFuture(dotDate(digits) ?? '', today))
		f.fail(name, 'That week is still to come. Check the last two digits, the year');
	else return digits;
	return undefined;
}

/** The tyre's fields, or undefined when something needs fixing (recorded on the form). */
export function readTyreFields(f: Form, today: string): TyreFields | undefined {
	const choice = f.choice('position', [...ALL_TYRE_POSITIONS, 'other'], 'other');
	const position =
		choice === 'other'
			? f.text('positionOther', { label: 'where the tyre goes', required: true, max: 40 })
			: choice;
	const brand = f.text('brand', { label: 'the brand', max: 60 });
	const model = f.text('model', { label: 'the model', max: 80 });
	const size = f.text('size', { label: 'the size', max: 40 });
	const dot = readDot(f, 'dot', today);
	const fittedDate = f.date('fittedDate', { label: 'the fitted date' });
	const fittedKm = f.km('fittedKm', { label: 'the odometer', max: 10_000_000 });
	const removedDate = f.date('removedDate', { label: 'the date it came off' });
	const removedKm = f.km('removedKm', { label: 'the odometer', max: 10_000_000 });
	if (fittedDate && inTheFuture(fittedDate, today))
		f.fail('fittedDate', "The date can't be in the future");
	if (removedDate && inTheFuture(removedDate, today))
		f.fail('removedDate', "The date can't be in the future");
	if (fittedDate && removedDate && removedDate < fittedDate)
		f.fail('removedDate', 'It came off before it was fitted');
	if (fittedKm !== undefined && removedKm !== undefined && removedKm < fittedKm)
		f.fail('removedKm', 'Less than when it was fitted');
	const notes = f.text('notes', { label: 'the notes', max: 5000 }) ?? '';
	if (!f.ok() || !position) return undefined;
	return {
		position,
		brand,
		model,
		size,
		dot,
		fittedDate,
		fittedKm,
		removedDate,
		removedKm: removedDate ? removedKm : undefined,
		notes
	};
}

/** A tyre as form values, to fill the edit form. */
export function tyreValues(
	tyre: Tyre,
	unit: DistanceUnit,
	type: VehicleType
): Record<string, string> {
	const known = tyrePositions(type).includes(tyre.position);
	return {
		position: known ? tyre.position : 'other',
		positionOther: known ? '' : tyre.position,
		brand: tyre.brand ?? '',
		model: tyre.model ?? '',
		size: tyre.size ?? '',
		dot: tyre.dot ?? '',
		fittedDate: tyre.fittedDate ?? '',
		fittedKm: distanceInput(tyre.fittedKm, unit),
		removedDate: tyre.removedDate ?? '',
		removedKm: distanceInput(tyre.removedKm, unit),
		notes: tyre.notes
	};
}

/**
 * A set of tyres fitted on the same day: the ticked positions, each with its
 * own size and DOT code, and the brand, model, date and odometer they share.
 */
export function readTyreSet(
	f: Form,
	positions: readonly string[],
	today: string
): TyreFields[] | undefined {
	const ticked = new Set(f.all('positions'));
	const chosen = positions
		.map((position, i) => ({ position, i }))
		.filter((p) => ticked.has(p.position));
	if (!chosen.length) f.fail('positions', 'Tick the positions the new tyres go on');
	const brand = f.text('brand', { label: 'the brand', max: 60 });
	const model = f.text('model', { label: 'the model', max: 80 });
	const fittedDate = f.date('fittedDate', { label: 'the fitted date' });
	const fittedKm = f.km('fittedKm', { label: 'the odometer', max: 10_000_000 });
	if (fittedDate && inTheFuture(fittedDate, today))
		f.fail('fittedDate', "The date can't be in the future");
	const notes = f.text('notes', { label: 'the notes', max: 5000 }) ?? '';
	const set = chosen.map(({ position, i }) => ({
		position,
		brand,
		model,
		size: f.text(`size${i}`, { label: 'the size', max: 40 }),
		dot: readDot(f, `dot${i}`, today),
		fittedDate,
		fittedKm,
		notes
	}));
	return f.ok() ? set : undefined;
}

export function readBatteryFields(f: Form): BatteryFields | undefined {
	const kind = f.choice('kind', BATTERY_KINDS, 'lead-12');
	const model = f.text('model', { label: 'the model', max: 120 });
	const fittedDate = f.date('fittedDate', { label: 'the fitted date' });
	const removedDate = f.date('removedDate', { label: 'the date it came out' });
	if (fittedDate && removedDate && removedDate < fittedDate)
		f.fail('removedDate', 'It came out before it was fitted');
	const notes = f.text('notes', { label: 'the notes', max: 5000 }) ?? '';
	if (!f.ok()) return undefined;
	return { kind, model, fittedDate, removedDate, notes };
}

export function batteryValues(battery: Battery): Record<string, string> {
	return {
		kind: battery.kind,
		model: battery.model ?? '',
		fittedDate: battery.fittedDate ?? '',
		removedDate: battery.removedDate ?? '',
		notes: battery.notes
	};
}

/** A tread depth: "3.5" or "3,5" mm. */
export function readTread(f: Form, today: string) {
	const mm = f.decimal('mm', { label: 'the depth', required: true, min: 0, max: 30 });
	const date = f.date('date', { label: 'the date', required: true });
	if (date && inTheFuture(date, today)) f.fail('date', 'The date is in the future');
	const note = f.text('note', { label: 'the note', max: 200 });
	if (!f.ok() || mm === undefined || !date) return undefined;
	return { mm, date, note };
}

/** A voltage reading: "12.6" or "12,6", 0 to 30 V. */
export function readReading(f: Form, today: string) {
	const volts = f.decimal('volts', { label: 'the voltage', required: true, min: 0, max: 30 });
	const date = f.date('date', { label: 'the date', required: true });
	if (date && inTheFuture(date, today)) f.fail('date', 'The date is in the future');
	const note = f.text('note', { label: 'the note', max: 200 });
	if (!f.ok() || volts === undefined || !date) return undefined;
	return { volts, date, note };
}
