import { fail, redirect } from '@sveltejs/kit';
import {
	listVehicles,
	createVehicle,
	deleteVehicle,
	emptyVehicleFile,
	newId
} from '#lib/server/vehicles.js';
import { writeFileAtomic } from '#lib/server/storage/files.js';
import { documentPath, imagePath } from '#lib/server/storage/paths.js';
import { readForm } from '#lib/server/form.js';
import { readVehicleFields } from '#lib/server/vehicle-form.js';
import { distanceUnit, todayHere } from '#lib/server/vehicle-page.js';
import { ImportError, MAX_IMPORT_BYTES, readImport } from '#lib/server/transfer.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const { vehicles } = await listVehicles();
	return { first: vehicles.length === 0, distance: await distanceUnit() };
};

export const actions: Actions = {
	create: async ({ request }) => {
		const f = readForm(await request.formData(), { distance: await distanceUnit() });
		const fields = readVehicleFields(f);
		const km = f.km('km', { label: 'the odometer', max: 10_000_000 });
		if (!f.ok()) return fail(400, { values: f.values(), errors: f.errors, importError: undefined });

		const file = emptyVehicleFile({ ...fields, status: 'active', history: [] });
		if (km !== undefined) {
			file.odometer.push({ id: newId(), date: todayHere(), km, source: 'manual' });
		}
		const slug = await createVehicle(file);
		redirect(303, `/v/${slug}`);
	},

	import: async ({ request }) => {
		const upload = (await request.formData()).get('file');
		if (!(upload instanceof File) || upload.size === 0) {
			return fail(400, { importError: 'Choose a Wrenchlog file to import' });
		}
		if (upload.size > MAX_IMPORT_BYTES) {
			return fail(400, { importError: 'That file is too large for a Wrenchlog vehicle file' });
		}
		let imported;
		try {
			imported = readImport(await upload.text());
		} catch (error) {
			if (error instanceof ImportError) return fail(400, { importError: error.message });
			throw error;
		}
		const slug = await createVehicle(imported.file);
		try {
			for (const image of imported.images) {
				await writeFileAtomic(imagePath(slug, image.id), image.bytes);
			}
			for (const document of imported.documents) {
				await writeFileAtomic(documentPath(slug, document.id), document.bytes);
			}
		} catch (error) {
			// All or nothing: a vehicle without its pictures and manuals would look complete but isn't.
			await deleteVehicle(slug);
			throw error;
		}
		redirect(303, `/v/${slug}`);
	}
};
