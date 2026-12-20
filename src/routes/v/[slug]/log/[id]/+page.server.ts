import { error, fail, redirect } from '@sveltejs/kit';
import {
	CHOOSE_AGAIN,
	deleteAttachmentFiles,
	MAX_ATTACHMENTS,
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
import { distanceInput } from '#lib/units.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { file, units } = await parent();
	const record = file.services.find((s) => s.id === params.id);
	if (!record) error(404, 'Service record not found');
	const s = (x: string | number | undefined) => (x === undefined ? '' : String(x));
	return {
		attachments: record.attachments,
		ticked: record.taskIds,
		values: {
			date: record.date,
			dateEstimated: record.dateEstimated ? 'on' : '',
			km: distanceInput(record.km, units.distance),
			title: record.title,
			notes: record.notes,
			cost: s(record.cost),
			// A workshop name without "who did it" (as imports make them) still shows, and is kept.
			who: record.diy === true ? 'diy' : record.diy === false || record.vendor ? 'shop' : '',
			vendor: s(record.vendor)
		}
	};
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const unit = await distanceUnit();
		const form = await request.formData();
		const f = readForm(form, { distance: unit });
		const fields = readServiceFields(f, todayHere());
		const values = f.values();
		const ticked = f.all('task');
		const removing = new Set(f.all('removeAttachment'));
		const { uploads, error: uploadError } = await readUploads(form);
		if (uploadError) f.fail('attachment', uploadError);
		if (!f.ok()) {
			const errors = { ...f.errors };
			if (uploads.length && !errors.attachment) errors.attachment = CHOOSE_AGAIN;
			return fail(400, { values, ticked, removing: [...removing], errors, ...NO_KM_PROBLEM });
		}

		// The new files are written first and removed again if the record isn't
		// saved; the removed ones are deleted only once it is.
		// Only into a vehicle that exists, so no stray folder is made.
		if (uploads.length) await requireVehicle(params.slug);
		const stored = await storeUploads(params.slug, uploads);
		let removed: string[] = [];
		let saved = false;
		let problems: ReturnType<typeof checkServiceAgainst> | null;
		try {
			problems = await changeVehicle(params.slug, (file) => {
				const record = file.services.find((s) => s.id === params.id);
				if (!record) error(404, 'Service record not found');
				const checked = checkServiceAgainst(file, fields, {
					except: params.id,
					unit,
					// An odometer value that isn't changed isn't questioned again.
					confirmedKm: f.bool('confirmKm') || record.km === fields.km
				});
				const kept = record.attachments.filter((a) => !removing.has(a.id));
				if (kept.length + stored.length > MAX_ATTACHMENTS)
					checked.errors.attachment = `A service keeps ${MAX_ATTACHMENTS} files at most: remove some first`;
				if (Object.keys(checked.errors).length) return checked;
				removed = record.attachments.filter((a) => removing.has(a.id)).map((a) => a.id);
				Object.assign(record, fields, { attachments: [...kept, ...stored] });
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
		if (problems) {
			const errors = { ...problems.errors };
			if (uploads.length && !errors.attachment) errors.attachment = CHOOSE_AGAIN;
			return fail(400, {
				values,
				ticked,
				removing: [...removing],
				errors,
				kmEntry: kmEntryPath(params.slug, problems.km?.entry),
				confirmKm: problems.km?.confirm
			});
		}
		await deleteAttachmentFiles(params.slug, removed);
		redirect(303, `/v/${params.slug}/history`);
	},

	delete: async ({ params }) => {
		const removed = await changeVehicle(params.slug, (file) => {
			const record = file.services.find((s) => s.id === params.id);
			file.services = file.services.filter((s) => s.id !== params.id);
			return record?.attachments.map((a) => a.id) ?? [];
		});
		await deleteAttachmentFiles(params.slug, removed);
		redirect(303, `/v/${params.slug}/history`);
	}
};
