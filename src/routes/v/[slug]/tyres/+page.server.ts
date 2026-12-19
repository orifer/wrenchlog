import { error, fail } from '@sveltejs/kit';
import { readReading } from '#lib/server/component-form.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle, todayHere } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions } from './$types';

export const actions: Actions = {
	/** A voltage reading for a battery. */
	reading: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const id = f.text('battery', { label: 'the battery', required: true, max: 64 });
		const reading = readReading(f, todayHere());
		if (!reading || !id) return fail(400, { battery: id, values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			const battery = file.batteries.find((b) => b.id === id);
			if (!battery) error(404, 'Battery not found');
			battery.readings.push({ id: newId(), ...reading });
		});
		return { battery: id, success: 'Saved' };
	}
};
