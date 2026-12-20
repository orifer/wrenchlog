/** Reading the part form, shared by adding and editing a part. */

import type { Part, VehicleFile } from '../schemas/vehicle';
import type { readForm } from './form';
import { formatInput } from '../format.js';

type Form = ReturnType<typeof readForm>;
export type PartFields = Omit<Part, 'id'>;

const WEB = /^https?:\/\/[^\s]+$/i;

/** Shop links, one per line; shared with the tool form. */
export function readLinks(f: Form): string[] {
	const links = [
		...new Set(
			(f.text('links', { label: 'the links', max: 20_000 }) ?? '')
				.split(/\s*\n\s*/)
				.map((l) => l.trim())
				.filter(Boolean)
		)
	];
	if (links.length > 10) f.fail('links', 'Keep it to 10 links');
	else if (links.some((l) => !WEB.test(l) || l.length > 2000))
		f.fail('links', 'Use web addresses starting with https://, one per line');
	return links;
}

/** The part's fields, or undefined when something needs fixing (recorded on the form). */
export function readPartFields(f: Form): PartFields | undefined {
	const name = f.text('name', { label: 'the name', required: true, max: 120 });

	const numbers = (f.text('partNumbers', { label: 'the part numbers', max: 2000 }) ?? '')
		.split(/[,;\n]/)
		.map((n) => n.trim())
		.filter(Boolean);
	const partNumbers = [...new Set(numbers)];
	if (partNumbers.length > 20) f.fail('partNumbers', 'Keep it to 20 part numbers');
	else if (partNumbers.some((n) => n.length > 60))
		f.fail('partNumbers', 'A part number can be at most 60 characters');

	const links = readLinks(f);
	const quantity = f.text('quantity', { label: 'how many', max: 40 });
	const price = f.money('price', { label: 'the price', max: 10_000_000 });
	const notes = f.text('notes', { label: 'the notes', max: 5000 }) ?? '';
	const taskIds = [...new Set(f.all('tasks'))];
	if (!f.ok() || !name) return undefined;
	return { name, partNumbers, quantity, price, links, notes, taskIds };
}

/** Keeps only links to tasks the vehicle has. */
export function knownTasks<T extends { taskIds: string[] }>(file: VehicleFile, fields: T): T {
	const known = new Set(file.tasks.map((t) => t.id));
	return { ...fields, taskIds: fields.taskIds.filter((id) => known.has(id)) };
}

/** A part as form values, to fill the edit form. */
export function partValues(part: Part): Record<string, string> {
	return {
		name: part.name,
		partNumbers: part.partNumbers.join(', '),
		links: part.links.join('\n'),
		quantity: part.quantity ?? '',
		price: part.price === undefined ? '' : formatInput(part.price, 2),
		notes: part.notes
	};
}
