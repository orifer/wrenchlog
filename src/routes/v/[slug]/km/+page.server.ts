import { inTheFuture } from '#lib/domain/dates.js';
import { fail, redirect } from '@sveltejs/kit';
import { readForm, type FieldErrors } from '#lib/server/form.js';
import { kmEntryPath, kmProblem, NO_KM_PROBLEM } from '#lib/server/km-check.js';
import { changeVehicle, distanceUnit, todayHere } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, params }) => {
		const unit = await distanceUnit();
		const f = readForm(await request.formData(), { distance: unit });
		const km = f.km('km', { label: 'the odometer', required: true, max: 10_000_000 });
		const date = f.date('date', { label: 'the date', required: true });
		if (date && inTheFuture(date, todayHere())) f.fail('date', "The date can't be in the future");
		if (!f.ok() || km === undefined || !date) {
			return fail(400, { values: f.values(), errors: f.errors, ...NO_KM_PROBLEM });
		}

		const confirmed = f.bool('confirmKm');
		const problem = await changeVehicle(params.slug, (file) => {
			const found = kmProblem(file, date, km, { unit, confirmed });
			if (found) return found;
			file.odometer.push({ id: newId(), date, km, source: 'manual' });
			return null;
		});
		if (problem) {
			const errors: FieldErrors = { km: problem.message };
			return fail(400, {
				values: f.values(),
				errors,
				kmEntry: kmEntryPath(params.slug, problem.entry),
				confirmKm: problem.confirm
			});
		}
		redirect(303, `/v/${params.slug}`);
	}
};
