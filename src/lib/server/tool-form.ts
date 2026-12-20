/** Reading the tool form, shared by adding and editing a tool. */

import type { Tool } from '../schemas/vehicle';
import type { readForm } from './form';
import { readLinks } from './part-form';
import { formatInput } from '../format.js';

type Form = ReturnType<typeof readForm>;
export type ToolFields = Omit<Tool, 'id'>;

/** The tool's fields, or undefined when something needs fixing (recorded on the form). */
export function readToolFields(f: Form): ToolFields | undefined {
	const name = f.text('name', { label: 'the name', required: true, max: 120 });
	const owned = f.choice('owned', ['yes', 'no'] as const, 'yes') === 'yes';
	const price = f.money('price', { label: 'the price', max: 10_000_000 });
	const links = readLinks(f);
	const notes = f.text('notes', { label: 'the notes', max: 5000 }) ?? '';
	const taskIds = [...new Set(f.all('tasks'))];
	if (!f.ok() || !name) return undefined;
	return { name, owned, price, links, notes, taskIds };
}

/** A tool as form values, to fill the edit form. */
export function toolValues(tool: Tool): Record<string, string> {
	return {
		name: tool.name,
		owned: tool.owned ? 'yes' : 'no',
		price: tool.price === undefined ? '' : formatInput(tool.price, 2),
		links: tool.links.join('\n'),
		notes: tool.notes
	};
}
