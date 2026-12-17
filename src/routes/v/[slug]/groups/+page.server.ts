import { fail } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { VehicleFile } from '#lib/schemas/vehicle.js';
import type { Actions } from './$types';

function sameName(file: VehicleFile, name: string, except?: string): boolean {
	return file.groups.some((g) => g.id !== except && g.name.toLowerCase() === name.toLowerCase());
}

/** Renumbers groups 0, 1, 2… in their current order. */
function renumber(file: VehicleFile): void {
	file.groups.sort((a, b) => a.order - b.order).forEach((g, i) => (g.order = i));
}

export const actions: Actions = {
	add: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const name = f.text('name', { label: 'a name', required: true, max: 80 });
		if (!name) return fail(400, { section: 'add', error: f.errors.name });
		const problem = await changeVehicle(params.slug, (file) => {
			if (sameName(file, name)) return `There's already a group called “${name}”`;
			renumber(file);
			file.groups.push({ id: newId(), name, order: file.groups.length });
			return null;
		});
		if (problem) return fail(400, { section: 'add', error: problem });
		return { section: 'add', success: `Added “${name}”` };
	},

	rename: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const id = f.text('id', { label: 'the group', required: true, max: 64 });
		const name = f.text('name', { label: 'a name', required: true, max: 80 });
		if (!id || !name) return fail(400, { section: id, error: f.errors.name ?? 'Group not found' });
		const problem = await changeVehicle(params.slug, (file) => {
			const group = file.groups.find((g) => g.id === id);
			if (!group) return 'Group not found';
			if (sameName(file, name, id)) return `There's already a group called “${name}”`;
			group.name = name;
			return null;
		});
		if (problem) return fail(400, { section: id, error: problem });
		return { section: id, success: 'Renamed' };
	},

	move: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const id = f.text('id', { label: 'the group', required: true, max: 64 });
		const direction = f.choice('direction', ['up', 'down'] as const, 'up');
		await changeVehicle(params.slug, (file) => {
			renumber(file);
			const i = file.groups.findIndex((g) => g.id === id);
			const j = direction === 'up' ? i - 1 : i + 1;
			if (i < 0 || j < 0 || j >= file.groups.length) return;
			[file.groups[i].order, file.groups[j].order] = [file.groups[j].order, file.groups[i].order];
			renumber(file);
		});
		return { section: id };
	},

	delete: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const id = f.text('id', { label: 'the group', required: true, max: 64 });
		await changeVehicle(params.slug, (file) => {
			file.groups = file.groups.filter((g) => g.id !== id);
			for (const t of file.tasks) if (t.groupId === id) t.groupId = null;
			renumber(file);
		});
		return { section: 'add', success: 'Group deleted; its tasks are now in Other' };
	}
};
