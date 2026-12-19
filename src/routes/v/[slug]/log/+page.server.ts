import { fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { checkServiceAgainst, readServiceFields } from '#lib/server/service-form.js';
import { changeVehicle, distanceUnit, todayHere } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { overview, today } = await parent();
	// "Mark as done" on a task ticks only that one; otherwise every due task.
	const only = url.searchParams.get('task');
	const ticked = only
		? overview.items.filter((i) => i.task.id === only).map((i) => i.task.id)
		: overview.items
				.filter((i) => i.schedule.status === 'overdue' || i.schedule.status === 'soon')
				.map((i) => i.task.id);
	return {
		ticked,
		values: {
			date: today,
			km: overview.currentKm !== undefined ? String(overview.currentKm) : ''
		}
	};
};

export const actions: Actions = {
	default: async ({ request, params }) => {
		const form = await request.formData();
		const unit = await distanceUnit();
		const f = readForm(form, { distance: unit });
		const fields = readServiceFields(f, todayHere());
		const values = f.values();
		const ticked = f.all('task');
		if (!f.ok()) return fail(400, { values, ticked, errors: f.errors });

		const errors = await changeVehicle(params.slug, (file) => {
			const problems = checkServiceAgainst(file, fields, undefined, unit);
			if (Object.keys(problems).length) return problems;
			file.services.push({ id: newId(), ...fields });
			return null;
		});
		if (errors) return fail(400, { values, ticked, errors });
		redirect(303, `/v/${params.slug}`);
	}
};
