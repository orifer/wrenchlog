import { error, fail } from '@sveltejs/kit';
import { readReading } from '#lib/server/component-form.js';
import { fieldError, readForm } from '#lib/server/form.js';
import { changeVehicle, todayHere } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import { MAX_BATTERY_READINGS } from '#lib/schemas/vehicle.js';
import type { Actions } from './$types';
import { formatNumber } from '#lib/format.js';

export const actions: Actions = {
	/** A voltage reading for a battery. */
	reading: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const id = f.text('battery', { label: 'the battery', required: true, max: 64 });
		const reading = readReading(f, todayHere());
		if (!reading || !id) return fail(400, { battery: id, values: f.values(), errors: f.errors });
		const full = await changeVehicle(params.slug, (file) => {
			const battery = file.batteries.find((b) => b.id === id);
			if (!battery) error(404, 'Battery not found');
			if (battery.readings.length >= MAX_BATTERY_READINGS) return true;
			battery.readings.push({ id: newId(), ...reading });
			return false;
		});
		if (full) {
			return fail(400, {
				battery: id,
				values: f.values(),
				errors: fieldError(
					'volts',
					`This battery already has ${formatNumber(MAX_BATTERY_READINGS)} readings, the most it can keep.`
				)
			});
		}
		return { battery: id, success: 'Saved' };
	}
};
