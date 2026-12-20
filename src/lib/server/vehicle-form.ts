/** Reads the create and edit vehicle forms. */

import {
	VEHICLE_COLOURS,
	VEHICLE_TYPES,
	type Vehicle,
	type VehicleColour
} from '../schemas/vehicle';
import type { readForm } from './form';
import { distanceInput, type DistanceUnit } from '../units';

type Form = ReturnType<typeof readForm>;

export type VehicleFields = Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'history'>;

export function readVehicleFields(f: Form): VehicleFields {
	return {
		name: f.text('name', { label: 'a name', required: true, max: 80 }) ?? '',
		type: f.choice('type', VEHICLE_TYPES, 'motorcycle'),
		colour: f.choice<VehicleColour | ''>('colour', [...VEHICLE_COLOURS, ''], '') || undefined,
		make: f.text('make', { label: 'the make', max: 80 }),
		model: f.text('model', { label: 'the model', max: 80 }),
		year: f.whole('year', { label: 'the year', min: 1885, max: 2200 }),
		manufactureDate: f.date('manufactureDate', { label: 'the manufacture date' }),
		ownedSince: f.date('ownedSince', { label: 'the date you got it' }),
		licensePlate: f.text('licensePlate', { label: 'the plate', max: 32 }),
		vin: f.text('vin', { label: 'the VIN', max: 32 }),
		rangeKm: f.km('rangeKm', { label: 'the range', max: 100_000 }),
		expectedKmPerYear: f.km('expectedKmPerYear', {
			label: 'the distance per year',
			max: 1_000_000
		}),
		laidUpUntil: f.date('laidUpUntil', { label: 'the laid-up date' }),
		notes: f.text('notes', { label: 'notes', max: 10_000 }) ?? '',
		maintenanceBudget: f.money('maintenanceBudget', { label: 'the budget', max: 10_000_000 }),
		workshopPrice: f.money('workshopPrice', { label: 'the workshop price', max: 10_000_000 })
	};
}

/** The form's starting values for an existing vehicle. */
export function vehicleValues(v: Vehicle, unit: DistanceUnit = 'km'): Record<string, string> {
	const s = (x: string | number | undefined) => (x === undefined ? '' : String(x));
	return {
		name: v.name,
		type: v.type,
		colour: s(v.colour),
		make: s(v.make),
		model: s(v.model),
		year: s(v.year),
		manufactureDate: s(v.manufactureDate),
		ownedSince: s(v.ownedSince),
		licensePlate: s(v.licensePlate),
		vin: s(v.vin),
		rangeKm: distanceInput(v.rangeKm, unit),
		expectedKmPerYear: distanceInput(v.expectedKmPerYear, unit),
		laidUpUntil: s(v.laidUpUntil),
		notes: v.notes,
		maintenanceBudget: s(v.maintenanceBudget),
		workshopPrice: s(v.workshopPrice)
	};
}
