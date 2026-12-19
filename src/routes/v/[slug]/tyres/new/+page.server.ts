import { fail, redirect } from '@sveltejs/kit';
import { readTyreFields } from '#lib/server/component-form.js';
import { readForm } from '#lib/server/form.js';
import { changeVehicle, distanceUnit } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { today } = await parent();
	const position = url.searchParams.get('position');
	return { values: { position: position === 'Rear' ? 'Rear' : 'Front', fittedDate: today } };
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const f = readForm(await request.formData(), { distance: await distanceUnit() });
		const fields = readTyreFields(f);
		if (!fields) return fail(400, { values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			// A new tyre in the same place takes over: the old one comes off.
			for (const old of file.tyres) {
				if (old.position === fields.position && !old.removedDate && fields.fittedDate) {
					old.removedDate = fields.fittedDate;
					if (fields.fittedKm !== undefined) old.removedKm = fields.fittedKm;
				}
			}
			file.tyres.push({ id: newId(), ...fields });
		});
		redirect(303, `/v/${params.slug}/tyres`);
	}
};
