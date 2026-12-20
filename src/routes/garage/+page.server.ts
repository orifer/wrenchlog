import { fail } from '@sveltejs/kit';
import { componentAlerts } from '#lib/domain/components.js';
import { overview } from '#lib/domain/overview.js';
import { readForm } from '#lib/server/form.js';
import { getSettings } from '#lib/server/settings.js';
import { changeVehicle, todayHere } from '#lib/server/vehicle-page.js';
import { listVehicles } from '#lib/server/vehicles.js';
import { statusLine } from '#lib/status.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [{ vehicles, broken }, settings] = await Promise.all([listVehicles(), getSettings()]);
	const today = todayHere();
	const cards = vehicles.map(({ slug, file }) => {
		const o = overview(file, settings.schedule, today);
		const alerts = componentAlerts(file, today);
		return {
			slug,
			name: file.vehicle.name,
			type: file.vehicle.type,
			colour: file.vehicle.colour,
			status: file.vehicle.status,
			ownedSince: file.vehicle.ownedSince,
			laidUpUntil: o.laidUpUntil,
			currentKm: o.currentKm,
			counts: o.counts,
			taskCount: file.tasks.length,
			// Old tyres and low batteries: one chip, red if any wants action now.
			parts: alerts.length
				? {
						level: alerts[0].level,
						text:
							alerts.length === 1 ? alerts[0].short : `Tyres & battery: ${alerts.length} to check`
					}
				: null,
			next: o.next
				? {
						name: o.next.task.name,
						line: statusLine(o.next.schedule, today, settings.units.distance)
							.replace(/^Due /, '')
							.replace(/^In /, 'in ')
					}
				: null
		};
	});
	return {
		active: cards.filter((c) => c.status === 'active'),
		archived: cards.filter((c) => c.status === 'archived'),
		broken,
		distance: settings.units.distance
	};
};

export const actions: Actions = {
	restore: async ({ request }) => {
		const f = readForm(await request.formData());
		const slug = f.text('slug', { label: 'the vehicle', required: true, max: 64 });
		if (!slug) return fail(400, { error: 'Vehicle not found' });
		await changeVehicle(slug, (file) => {
			file.vehicle.status = 'active';
		});
		return { restored: slug };
	}
};
