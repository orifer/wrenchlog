import { fail, redirect } from '@sveltejs/kit';
import {
	fitSet,
	samePosition,
	setPositions,
	tyreLists,
	tyrePositions
} from '#lib/domain/components.js';
import { readTyreSet } from '#lib/server/component-form.js';
import { readForm } from '#lib/server/form.js';
import {
	changeVehicle,
	distanceUnit,
	requireVehicle,
	todayHere
} from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { today, file } = await parent();
	const { fitted } = tyreLists(file);
	const ticked = setPositions(file.vehicle.type);
	const values: Record<string, string> = { fittedDate: today };
	// Sizes rarely change: start from the tyre in each place now.
	tyrePositions(file.vehicle.type).forEach((position, i) => {
		const now = fitted.find((t) => samePosition(t.position, position));
		values[`size${i}`] = now?.size ?? '';
	});
	return { values, ticked: [...ticked] };
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const f = readForm(await request.formData(), { distance: await distanceUnit() });
		const { vehicle } = await requireVehicle(params.slug);
		const set = readTyreSet(f, tyrePositions(vehicle.type), todayHere());
		if (!set)
			return fail(400, { values: f.values(), ticked: f.all('positions'), errors: f.errors });
		await changeVehicle(params.slug, (file) => {
			fitSet(file.tyres, set, newId);
		});
		redirect(303, `/v/${params.slug}/tyres`);
	}
};
