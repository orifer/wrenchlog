import { formatNumber } from './format.js';
/**
 * Units. Everything is stored in km, bar and Nm; these turn stored values into
 * the units chosen in Settings and back.
 */

export const DISTANCE_UNITS = ['km', 'mi'] as const;
export const PRESSURE_UNITS = ['bar', 'psi'] as const;
export const TORQUE_UNITS = ['Nm', 'lb-ft'] as const;

export type DistanceUnit = (typeof DISTANCE_UNITS)[number];
export type PressureUnit = (typeof PRESSURE_UNITS)[number];
export type TorqueUnit = (typeof TORQUE_UNITS)[number];

export interface Units {
	distance: DistanceUnit;
	pressure: PressureUnit;
	torque: TorqueUnit;
}

export const DEFAULT_UNITS: Units = { distance: 'km', pressure: 'bar', torque: 'Nm' };

export const KM_PER_MILE = 1.609344;
const PSI_PER_BAR = 14.503774;
const LBFT_PER_NM = 0.737562;

/** km → the distance unit (not rounded). */
export function toDistance(km: number, unit: DistanceUnit): number {
	return unit === 'mi' ? km / KM_PER_MILE : km;
}

/** A whole number in the distance unit → whole km to store. */
export function fromDistance(value: number, unit: DistanceUnit): number {
	return unit === 'mi' ? Math.round(value * KM_PER_MILE) : value;
}

/** A stored km value as a whole number in the unit, to fill a form field. */
export function distanceInput(km: number | undefined, unit: DistanceUnit): string {
	return km === undefined ? '' : String(Math.round(toDistance(km, unit)));
}

/** Names a value can be written with in the notebook, by unit. */
const SPELLINGS: Record<string, PressureUnit | TorqueUnit> = {
	bar: 'bar',
	psi: 'psi',
	nm: 'Nm',
	'n·m': 'Nm',
	'n m': 'Nm',
	'lb-ft': 'lb-ft',
	'lb ft': 'lb-ft',
	'lbf·ft': 'lb-ft',
	'lbf ft': 'lb-ft',
	'ft-lb': 'lb-ft',
	'ft-lbs': 'lb-ft',
	'ft lb': 'lb-ft'
};

/**
 * A notebook value written in a pressure or torque unit other than the chosen
 * one, converted: "110" "Nm" → "81 lb-ft". Ranges like "2.3–2.5" convert each
 * end. Undefined when there's nothing to convert.
 */
export function convertValue(value: string, unit: string, units: Units): string | undefined {
	const from = SPELLINGS[unit.trim().toLowerCase()];
	if (!from) return undefined;
	const to =
		from === 'bar' || from === 'psi' ? units.pressure : (units.torque as PressureUnit | TorqueUnit);
	if (from === to) return undefined;
	const factor =
		from === 'bar'
			? PSI_PER_BAR
			: from === 'psi'
				? 1 / PSI_PER_BAR
				: from === 'Nm'
					? LBFT_PER_NM
					: 1 / LBFT_PER_NM;
	const numbers = value.trim().split(/\s*(?:–|-|to)\s*/);
	if (!numbers.length || numbers.some((n) => !/^\d+(?:[.,]\d+)?$/.test(n))) return undefined;
	const converted = numbers.map((n) => {
		const x = Number(n.replace(',', '.')) * factor;
		if (to === 'bar') return formatNumber(x, 2);
		// Whole numbers, except small torques, where rounding would lose too much: 1.5 Nm ≈ 1.1 lb-ft.
		if (to !== 'psi' && x < 10) return formatNumber(Math.round(x * 10) / 10, 0, 1);
		return formatNumber(Math.round(x));
	});
	return `${converted.join('–')} ${to}`;
}
