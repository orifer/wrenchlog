import { error, fail, redirect } from '@sveltejs/kit';
import { readTread, readTyreFields, tyreValues } from '#lib/server/component-form.js';
import { fieldError, readForm } from '#lib/server/form.js';
import { changeVehicle, distanceUnit, todayHere } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import { MAX_TREAD_READINGS } from '#lib/schemas/vehicle.js';
import type { Actions, PageServerLoad } from './$types';
import { formatNumber } from '#lib/format.js';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file, units } = await parent();
	const tyre = file.tyres.find((t) => t.id === params.id);
	if (!tyre) error(404, 'Tyre not found');
	return { tyre, values: tyreValues(tyre, units.distance, file.vehicle.type) };
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const f = readForm(await request.formData(), { distance: await distanceUnit() });
		const fields = readTyreFields(f, todayHere());
		if (!fields) return fail(400, { values: f.values(), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			const tyre = file.tyres.find((t) => t.id === params.id);
			if (!tyre) error(404, 'Tyre not found');
			Object.assign(tyre, fields);
		});
		redirect(303, `/v/${params.slug}/tyres`);
	},

	/** A tread depth for this tyre. */
	tread: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const reading = readTread(f, todayHere());
		if (!reading) return fail(400, { tread: true, values: f.values(), errors: f.errors });
		const full = await changeVehicle(params.slug, (file) => {
			const tyre = file.tyres.find((t) => t.id === params.id);
			if (!tyre) error(404, 'Tyre not found');
			if (tyre.tread.length >= MAX_TREAD_READINGS) return true;
			tyre.tread.push({ id: newId(), ...reading });
			return false;
		});
		if (full) {
			return fail(400, {
				tread: true,
				values: f.values(),
				errors: fieldError(
					'mm',
					`This tyre already has ${formatNumber(MAX_TREAD_READINGS)} readings, the most it can keep.`
				)
			});
		}
		return { tread: true, success: 'Saved' };
	},

	deleteTread: async ({ request, params }) => {
		const id = (await request.formData()).get('reading');
		await changeVehicle(params.slug, (file) => {
			const tyre = file.tyres.find((t) => t.id === params.id);
			if (!tyre) error(404, 'Tyre not found');
			tyre.tread = tyre.tread.filter((r) => r.id !== id);
		});
		return { success: 'Reading deleted' };
	},

	delete: async ({ params }) => {
		await changeVehicle(params.slug, (file) => {
			file.tyres = file.tyres.filter((t) => t.id !== params.id);
		});
		redirect(303, `/v/${params.slug}/tyres`);
	}
};
