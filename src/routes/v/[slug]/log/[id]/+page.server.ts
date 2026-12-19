import { error, fail, redirect } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { checkServiceAgainst, readServiceFields } from '#lib/server/service-form.js';
import { changeVehicle, distanceUnit, todayHere } from '#lib/server/vehicle-page.js';
import { distanceInput } from '#lib/units.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file, units } = await parent();
	const record = file.services.find((s) => s.id === params.id);
	if (!record) error(404, 'Service record not found');
	const s = (x: string | number | undefined) => (x === undefined ? '' : String(x));
	return {
		ticked: record.taskIds,
		values: {
			date: record.date,
			dateEstimated: record.dateEstimated ? 'on' : '',
			km: distanceInput(record.km, units.distance),
			title: record.title,
			notes: record.notes,
			cost: s(record.cost),
			who: record.diy === undefined ? '' : record.diy ? 'diy' : 'shop',
			vendor: s(record.vendor)
		}
	};
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const unit = await distanceUnit();
		const f = readForm(await request.formData(), { distance: unit });
		const fields = readServiceFields(f, todayHere());
		const values = f.values();
		const ticked = f.all('task');
		if (!f.ok()) return fail(400, { values, ticked, errors: f.errors });

		const errors = await changeVehicle(params.slug, (file) => {
			const record = file.services.find((s) => s.id === params.id);
			if (!record) error(404, 'Service record not found');
			const problems = checkServiceAgainst(file, fields, params.id, unit);
			if (Object.keys(problems).length) return problems;
			Object.assign(record, fields);
			return null;
		});
		if (errors) return fail(400, { values, ticked, errors });
		redirect(303, `/v/${params.slug}/history`);
	},

	delete: async ({ params }) => {
		await changeVehicle(params.slug, (file) => {
			file.services = file.services.filter((s) => s.id !== params.id);
		});
		redirect(303, `/v/${params.slug}/history`);
	}
};
