import { fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { kmProblem } from '#lib/server/km-check.js';
import { changeVehicle, distanceUnit, todayHere } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, params }) => {
		const unit = await distanceUnit();
		const f = readForm(await request.formData(), { distance: unit });
		const km = f.km('km', { label: 'the odometer', required: true, max: 10_000_000 });
		const date = f.date('date', { label: 'the date', required: true });
		if (date && date > todayHere()) f.fail('date', "The date can't be in the future");
		if (!f.ok() || km === undefined || !date) {
			return fail(400, { values: f.values(), errors: f.errors });
		}

		const problem = await changeVehicle(params.slug, (file) => {
			const message = kmProblem(file, date, km, undefined, unit);
			if (message) return message;
			file.odometer.push({ id: newId(), date, km, source: 'manual' });
			return null;
		});
		if (problem) {
			const errors: Record<string, string> = { km: problem };
			return fail(400, { values: f.values(), errors });
		}
		redirect(303, `/v/${params.slug}`);
	}
};
