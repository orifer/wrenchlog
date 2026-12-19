/**
 * Reads and checks submitted form fields. Each reader records a message for
 * its field when the value is unusable, so a form can show every problem at once.
 */

import { isIsoDate } from '../domain/dates';
import { fromDistance, type DistanceUnit } from '../units';

export type FieldErrors = Record<string, string>;

interface NumberOptions {
	label: string;
	required?: boolean;
	min?: number;
	max?: number;
}

/** "41,180", "41 180" and "41.180" all mean 41180. */
function parseWhole(raw: string): number | undefined {
	const cleaned = raw.replace(/[\s,.'_]/g, '');
	return /^\d+$/.test(cleaned) ? Number(cleaned) : undefined;
}

/** "48.80" and "48,80" both mean 48.8. */
function parseDecimal(raw: string): number | undefined {
	let cleaned = raw.replace(/[\s_]/g, '');
	if (!cleaned.includes('.')) cleaned = cleaned.replace(',', '.');
	else cleaned = cleaned.replace(/,/g, '');
	return /^\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : undefined;
}

/** `distance`: the unit km fields are entered in (Settings → Units); they're stored in km. */
export function readForm(form: FormData, opts: { distance?: DistanceUnit } = {}) {
	const unit = opts.distance ?? 'km';
	const errors: FieldErrors = {};

	function raw(name: string): string {
		const value = form.get(name);
		return typeof value === 'string' ? value.trim() : '';
	}

	function number(
		name: string,
		parse: (raw: string) => number | undefined,
		opts: NumberOptions,
		kind: string
	): number | undefined {
		const value = raw(name);
		if (!value) {
			if (opts.required) errors[name] = `Enter ${opts.label}`;
			return undefined;
		}
		const n = parse(value);
		if (n === undefined) {
			errors[name] = `${capitalise(opts.label)} must be ${kind}`;
			return undefined;
		}
		if (opts.min !== undefined && n < opts.min) {
			errors[name] = `${capitalise(opts.label)} must be at least ${opts.min}`;
			return undefined;
		}
		if (opts.max !== undefined && n > opts.max) {
			errors[name] = `${capitalise(opts.label)} must be at most ${opts.max}`;
			return undefined;
		}
		return n;
	}

	return {
		errors,
		ok: () => Object.keys(errors).length === 0,
		/** Records a problem found by the caller. */
		fail(name: string, message: string) {
			errors[name] = message;
		},
		text(
			name: string,
			opts: { label: string; required?: boolean; max: number }
		): string | undefined {
			const value = raw(name);
			if (!value) {
				if (opts.required) errors[name] = `Enter ${opts.label}`;
				return undefined;
			}
			if (value.length > opts.max) {
				errors[name] = `${capitalise(opts.label)} can be at most ${opts.max} characters`;
				return undefined;
			}
			return value;
		},
		whole(name: string, opts: NumberOptions) {
			return number(name, parseWhole, opts, 'a whole number');
		},
		/** A whole distance entered in the chosen unit, returned in km. */
		km(name: string, opts: NumberOptions) {
			const value = number(name, parseWhole, opts, 'a whole number');
			return value === undefined ? undefined : fromDistance(value, unit);
		},
		decimal(name: string, opts: NumberOptions) {
			return number(name, parseDecimal, opts, 'a number');
		},
		date(name: string, opts: { label: string; required?: boolean }): string | undefined {
			const value = raw(name);
			if (!value) {
				if (opts.required) errors[name] = `Enter ${opts.label}`;
				return undefined;
			}
			if (!isIsoDate(value)) {
				errors[name] = `${capitalise(opts.label)} must be a date like 2027-03-14`;
				return undefined;
			}
			return value;
		},
		/** A checkbox or a "true"/"false" choice. */
		bool(name: string): boolean {
			const value = raw(name);
			return value === 'on' || value === 'true' || value === '1';
		},
		/** One of a fixed set of values. */
		choice<T extends string>(name: string, options: readonly T[], fallback: T): T {
			const value = raw(name);
			return (options as readonly string[]).includes(value) ? (value as T) : fallback;
		},
		/** Every value of a repeated field, such as ticked checkboxes. */
		all(name: string): string[] {
			return form.getAll(name).filter((v): v is string => typeof v === 'string' && v.length > 0);
		},
		/** The raw text of every field, to show the form again after a problem. */
		values(): Record<string, string> {
			const out: Record<string, string> = {};
			for (const [key, value] of form.entries()) {
				if (typeof value === 'string' && !(key in out)) out[key] = value;
			}
			return out;
		}
	};
}

function capitalise(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}
