/**
 * Reads and checks submitted form fields. Each reader records a message for
 * its field when the value is unusable, so a form can show every problem at once.
 */

import { isIsoDate } from '../domain/dates';
import { fromDistance, toDistance, type DistanceUnit } from '../units';

export type FieldErrors = Record<string, string>;

/** One field's message, typed like readForm's errors so either can be sent back. */
export function fieldError(name: string, message: string): FieldErrors {
	return { [name]: message };
}

interface NumberOptions {
	label: string;
	required?: boolean;
	min?: number;
	max?: number;
}

/** What a number parser gives back: the number, or why the text isn't one. */
type Parsed = number | { problem: (label: string) => string };

/** "1,250", "1.250" and "1.250.000": groups of three digits after the first. */
const GROUPED = /^\d{1,3}([.,]\d{3})+$/;

/**
 * "41,180", "41 180" and "41.180" all mean 41180. A dot or comma counts as a
 * thousands separator only when exactly three digits follow it, so "41180.5"
 * and "1,5" are refused instead of being read as 411805 and 15.
 */
function parseWhole(raw: string): Parsed | undefined {
	const cleaned = raw.replace(/[\s'_]/g, '');
	if (/^\d+$/.test(cleaned)) return Number(cleaned);
	if (GROUPED.test(cleaned)) return Number(cleaned.replace(/[.,]/g, ''));
	if (/^\d+[.,]\d+$/.test(cleaned))
		return { problem: (label) => `${capitalise(label)} must be a whole number, without decimals` };
	return undefined;
}

/**
 * "48.80" and "48,80" both mean 48.8. With both separators, the last one is
 * the decimal: "1.250,50" and "1,250.50" are both 1250.5. A single separator
 * followed by exactly three digits, as in "1.250", could be either. Amounts of
 * money never have three decimals, so there it is refused with a question;
 * other numbers, such as a voltage, read it as decimals.
 */
function parseDecimal(raw: string, money = false): Parsed | undefined {
	const cleaned = raw.replace(/[\s'_]/g, '');
	if (/^\d+$/.test(cleaned)) return Number(cleaned);
	const last = Math.max(cleaned.lastIndexOf('.'), cleaned.lastIndexOf(','));
	if (last < 0) return undefined;
	const whole = cleaned.slice(0, last);
	const fraction = cleaned.slice(last + 1);
	const sep = cleaned[last];
	const other = sep === '.' ? ',' : '.';

	if (whole.includes(other)) {
		// Both kinds: the other one only groups thousands.
		if (!GROUPED.test(whole) || whole.includes(sep) || !/^\d+$/.test(fraction)) return undefined;
		return Number(`${whole.replace(/[.,]/g, '')}.${fraction}`);
	}
	if (whole.includes(sep)) {
		// The same separator more than once: thousands, as in "1.250.000".
		return GROUPED.test(cleaned) ? Number(cleaned.replace(/[.,]/g, '')) : undefined;
	}
	if (!/^\d+$/.test(whole) || !/^\d+$/.test(fraction)) return undefined;
	if (money && fraction.length === 3 && whole !== '0') {
		return {
			problem: () =>
				`Is that ${whole}${fraction}? Write it as ${whole}${fraction}, or with two decimals, such as ${whole},${fraction.slice(0, 2)}`
		};
	}
	return Number(`${whole}.${fraction}`);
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
		parse: (raw: string) => Parsed | undefined,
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
		if (typeof n === 'object') {
			errors[name] = n.problem(opts.label);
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
			opts: {
				label: string;
				required?: boolean;
				max: number;
				/** Keep spaces and tabs at the start of the first line, such as a table's empty first cell. */
				keepIndent?: boolean;
			}
		): string | undefined {
			const given = form.get(name);
			const value = opts.keepIndent
				? typeof given === 'string'
					? given.replace(/^(\s*\n)+/, '').trimEnd()
					: ''
				: raw(name);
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
		/** A distance typed in the chosen unit, as km. `max` is in km, as stored. */
		km(name: string, opts: NumberOptions) {
			const max = opts.max === undefined ? undefined : Math.floor(toDistance(opts.max, unit));
			const value = number(name, parseWhole, { ...opts, max }, 'a whole number');
			return value === undefined ? undefined : fromDistance(value, unit);
		},
		decimal(name: string, opts: NumberOptions) {
			return number(name, parseDecimal, opts, 'a number');
		},
		/** An amount of money, rounded to cents. */
		money(name: string, opts: NumberOptions) {
			const value = number(name, (raw) => parseDecimal(raw, true), opts, 'an amount, like 104,20');
			return value === undefined ? undefined : Math.round(value * 100) / 100;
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
