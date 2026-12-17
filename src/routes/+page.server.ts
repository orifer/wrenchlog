import { redirect } from '@sveltejs/kit';
import { listVehicles } from '#lib/server/vehicles.js';
import type { PageServerLoad } from './$types';

/** With one active vehicle, open it; with none yet, start by adding one; otherwise the garage. */
export const load: PageServerLoad = async () => {
	const { vehicles, broken } = await listVehicles();
	const active = vehicles.filter((v) => v.file.vehicle.status === 'active');
	if (active.length === 1 && broken.length === 0) redirect(303, `/v/${active[0].slug}`);
	if (vehicles.length === 0 && broken.length === 0) redirect(303, '/garage/new');
	redirect(303, '/garage');
};
