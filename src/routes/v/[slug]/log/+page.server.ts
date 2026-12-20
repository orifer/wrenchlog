import { fail, redirect } from '@sveltejs/kit';
import {
	CHOOSE_AGAIN,
	deleteAttachmentFiles,
	readUploads,
	storeUploads
} from '#lib/server/attachments.js';
import { readForm } from '#lib/server/form.js';
import { checkServiceAgainst, readServiceFields } from '#lib/server/service-form.js';
import { kmEntryPath, NO_KM_PROBLEM } from '#lib/server/km-check.js';
import {
	changeVehicle,
	distanceUnit,
	requireVehicle,
	todayHere
} from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import { distanceInput } from '#lib/units.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { overview, today, units } = await parent();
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
			// In the unit the field is labelled with, as the edit page does.
			km: distanceInput(overview.currentKm, units.distance)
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
		const { uploads, error: uploadError } = await readUploads(form);
		if (uploadError) f.fail('attachment', uploadError);
		if (!f.ok()) {
			const errors = { ...f.errors };
			if (uploads.length && !errors.attachment) errors.attachment = CHOOSE_AGAIN;
			return fail(400, { values, ticked, errors, ...NO_KM_PROBLEM });
		}

		// The files are written first and removed again if the record isn't saved.
		// Only into a vehicle that exists, so no stray folder is made.
		if (uploads.length) await requireVehicle(params.slug);
		const stored = await storeUploads(params.slug, uploads);
		let saved = false;
		let problems: ReturnType<typeof checkServiceAgainst> | null;
		try {
			problems = await changeVehicle(params.slug, (file) => {
				const checked = checkServiceAgainst(file, fields, {
					unit,
					confirmedKm: f.bool('confirmKm')
				});
				if (Object.keys(checked.errors).length) return checked;
				file.services.push({ id: newId(), ...fields, attachments: stored });
				return null;
			});
			saved = !problems;
		} finally {
			if (!saved)
				await deleteAttachmentFiles(
					params.slug,
					stored.map((a) => a.id)
				);
		}
		if (problems)
			return fail(400, {
				values,
				ticked,
				errors: { ...problems.errors, ...(uploads.length ? { attachment: CHOOSE_AGAIN } : {}) },
				kmEntry: kmEntryPath(params.slug, problems.km?.entry),
				confirmKm: problems.km?.confirm
			});
		redirect(303, `/v/${params.slug}`);
	}
};
