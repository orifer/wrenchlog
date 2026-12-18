import { fail } from '@sveltejs/kit';
import { readForm } from '#lib/server/form.js';
import { changeVehicle } from '#lib/server/vehicle-page.js';
import { newId } from '#lib/server/vehicles.js';
import type { VehicleFile } from '#lib/schemas/vehicle.js';
import type { Actions } from './$types';

function sameName(file: VehicleFile, name: string, except?: string): boolean {
	return file.sections.some((g) => g.id !== except && g.name.toLowerCase() === name.toLowerCase());
}

/** Renumbers sections 0, 1, 2… in their current order. */
function renumber(file: VehicleFile): void {
	file.sections.sort((a, b) => a.order - b.order).forEach((g, i) => (g.order = i));
}

export const actions: Actions = {
	add: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const name = f.text('name', { label: 'a name', required: true, max: 80 });
		if (!name) return fail(400, { section: 'add', error: f.errors.name });
		const problem = await changeVehicle(params.slug, (file) => {
			if (sameName(file, name)) return `There's already a section called “${name}”`;
			renumber(file);
			file.sections.push({ id: newId(), name, order: file.sections.length });
			return null;
		});
		if (problem) return fail(400, { section: 'add', error: problem });
		return { section: 'add', success: `Added “${name}”` };
	},

	rename: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const id = f.text('id', { label: 'the section', required: true, max: 64 });
		const name = f.text('name', { label: 'a name', required: true, max: 80 });
		if (!id || !name)
			return fail(400, { section: id, error: f.errors.name ?? 'Section not found' });
		const problem = await changeVehicle(params.slug, (file) => {
			const section = file.sections.find((g) => g.id === id);
			if (!section) return 'Section not found';
			if (sameName(file, name, id)) return `There's already a section called “${name}”`;
			section.name = name;
			return null;
		});
		if (problem) return fail(400, { section: id, error: problem });
		return { section: id, success: 'Renamed' };
	},

	move: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const id = f.text('id', { label: 'the section', required: true, max: 64 });
		const direction = f.choice('direction', ['up', 'down'] as const, 'up');
		await changeVehicle(params.slug, (file) => {
			renumber(file);
			const i = file.sections.findIndex((g) => g.id === id);
			const j = direction === 'up' ? i - 1 : i + 1;
			if (i < 0 || j < 0 || j >= file.sections.length) return;
			[file.sections[i].order, file.sections[j].order] = [
				file.sections[j].order,
				file.sections[i].order
			];
			renumber(file);
		});
		return { section: id };
	},

	delete: async ({ request, params }) => {
		const f = readForm(await request.formData());
		const id = f.text('id', { label: 'the section', required: true, max: 64 });
		await changeVehicle(params.slug, (file) => {
			file.sections = file.sections.filter((g) => g.id !== id);
			const unsorted = file.blocks.filter((b) => b.sectionId === null);
			let next = Math.max(-1, ...unsorted.map((b) => b.order)) + 1;
			for (const b of file.blocks)
				if (b.sectionId === id) Object.assign(b, { sectionId: null, order: next++ });
			renumber(file);
		});
		return { section: 'add', success: 'Section deleted; its blocks are kept, without a section' };
	}
};
