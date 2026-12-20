/**
 * Notebook helpers shared by the server and the screens: showing values,
 * resolving value references in steps, the plain-text formats the block
 * editors use, and search.
 */

import type { Block, BlockOf, BlockType, NotebookSection, ValueEntry } from '../schemas/notebook';
import type { VehicleFile } from '../schemas/vehicle';
import { partText } from './parts';
import { toolText } from './tools';

export const BLOCK_KINDS: {
	type: BlockType;
	name: string;
	/** Its line icon (components/Icon.svelte). */
	icon: 'value' | 'table' | 'steps' | 'note' | 'checklist' | 'link' | 'manual' | 'image';
	hint: string;
	/** Not offered yet: needs uploads (images, documents). */
	later?: boolean;
}[] = [
	{
		type: 'value',
		name: 'Value',
		icon: 'value',
		hint: 'Torque, capacity, gap. With optional conditions'
	},
	{ type: 'table', name: 'Table', icon: 'table', hint: 'Rows × columns, e.g. pressures by season' },
	{ type: 'steps', name: 'Steps', icon: 'steps', hint: 'A procedure, with linked values' },
	{ type: 'note', name: 'Note', icon: 'note', hint: 'Free text, reminders, observations' },
	{ type: 'checklist', name: 'Checklist', icon: 'checklist', hint: 'Things to bring or check' },
	{ type: 'link', name: 'Link or video', icon: 'link', hint: 'Shop page, how-to video' },
	{
		type: 'manualPage',
		name: 'Manual page',
		icon: 'manual',
		hint: 'Jump straight to a page of a manual'
	},
	{ type: 'image', name: 'Image', icon: 'image', hint: 'Diagram or photo for reference' }
];

export function kindName(type: BlockType): string {
	return BLOCK_KINDS.find((k) => k.type === type)?.name ?? type;
}

/** A block's heading: its title, or a stand-in for blocks that don't need one. */
export function blockTitle(block: Block): string {
	if (block.title) return block.title;
	switch (block.type) {
		case 'note':
			return firstLine(block.text, 60);
		case 'link':
			return hostOf(block.url);
		case 'manualPage':
			return `Page ${block.page}`;
		case 'image':
			return block.caption ? firstLine(block.caption, 60) : kindName(block.type);
		default:
			return kindName(block.type);
	}
}

function firstLine(text: string, max: number): string {
	const line = text.split('\n', 1)[0].trim();
	return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

export function hostOf(url: string): string {
	try {
		return new URL(url).host.replace(/^www\./, '');
	} catch {
		return url;
	}
}

/** One value with its unit, e.g. "25 Nm". */
export function withUnit(value: string, unit: string): string {
	return unit ? `${value} ${unit}` : value;
}

/** A value block in one line: "25 Nm", or "IN 0.10–0.20 · EX 0.20–0.30 mm". */
export function valueSummary(block: BlockOf<'value'>): string {
	if (block.values.length === 1 && !block.values[0].conditions.length) {
		return withUnit(block.values[0].value, block.unit);
	}
	const parts = block.values.map((v) =>
		v.conditions.length ? `${v.conditions.join(', ')} ${v.value}` : v.value
	);
	return withUnit(parts.join(' · '), block.unit);
}

// ---- References from steps to value blocks

const REFERENCE = /\{\{value:([A-Za-z0-9_-]{1,64})\}\}/g;

export function valueReference(blockId: string): string {
	return `{{value:${blockId}}}`;
}

export type StepPart =
	| { kind: 'text'; text: string }
	| { kind: 'value'; blockId: string; title: string; text: string }
	| { kind: 'missing'; blockId: string };

/** Splits step text into plain text and the values it refers to, with their current value. */
export function stepParts(text: string, blocks: Block[]): StepPart[] {
	const parts: StepPart[] = [];
	let last = 0;
	for (const match of text.matchAll(REFERENCE)) {
		if (match.index > last) parts.push({ kind: 'text', text: text.slice(last, match.index) });
		const block = blocks.find((b) => b.id === match[1]);
		parts.push(
			block?.type === 'value'
				? { kind: 'value', blockId: block.id, title: blockTitle(block), text: valueSummary(block) }
				: { kind: 'missing', blockId: match[1] }
		);
		last = match.index + match[0].length;
	}
	if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) });
	return parts;
}

/** Step text with references written out, e.g. for search. */
export function stepText(text: string, blocks: Block[]): string {
	return stepParts(text, blocks)
		.map((p) => (p.kind === 'text' ? p.text : p.kind === 'value' ? p.text : ''))
		.join('');
}

/** Ids of value blocks a block refers to. */
export function referencedIds(block: Block): string[] {
	if (block.type !== 'steps') return [];
	return block.steps.flatMap((s) => [...s.text.matchAll(REFERENCE)].map((m) => m[1]));
}

/**
 * Before a value block is deleted: steps that refer to it get its current value
 * written in, so they still read correctly.
 */
const MAX_STEP_LENGTH = 2000;

export function inlineReferences(blocks: Block[], deleted: BlockOf<'value'>): void {
	const value = valueSummary(deleted);
	const token = valueReference(deleted.id);
	for (const block of blocks) {
		if (block.type !== 'steps') continue;
		for (const step of block.steps) {
			if (!step.text.includes(token)) continue;
			const text = step.text.split(token).join(value);
			// A long value written in can't make the step longer than a step may be.
			step.text = text.length > MAX_STEP_LENGTH ? `${text.slice(0, MAX_STEP_LENGTH - 1)}…` : text;
		}
	}
}

// ---- Plain-text formats used by the editors

/** Non-empty, trimmed lines. */
export function lines(text: string): string[] {
	return text
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);
}

/**
 * Values, one per line: "2.4", or with conditions before a colon:
 * "winter, solo: 2.4". A colon inside the value (e.g. 10:30) needs conditions
 * first or is kept as the value when nothing before it looks like a condition.
 */
export function parseValues(text: string): ValueEntry[] {
	return lines(text).map((line) => {
		const colon = line.indexOf(':');
		if (colon > 0 && colon < line.length - 1 && !/^\d+$/.test(line.slice(0, colon).trim())) {
			const conditions = line
				.slice(0, colon)
				.split(',')
				.map((c) => c.trim())
				.filter(Boolean);
			const value = line.slice(colon + 1).trim();
			if (conditions.length && value) return { conditions, value };
		}
		return { conditions: [], value: line };
	});
}

export function formatValues(values: ValueEntry[]): string {
	return values
		.map((v) => (v.conditions.length ? `${v.conditions.join(', ')}: ${v.value}` : v.value))
		.join('\n');
}

/**
 * A table typed or pasted as text: the first line holds the column names, cells
 * are separated by tabs (pasted from a spreadsheet) or by "|". An empty first
 * cell, as above row labels, is kept. "\|" is a "|" inside a cell.
 */
export function parseTable(text: string): { columns: string[]; rows: string[][] } {
	const rows = text
		.split(/\r?\n/)
		.filter((l) => l.trim())
		.map((line) => {
			if (line.includes('\t')) return line.split('\t').map((c) => c.trim());
			const cells = line.split(/(?<!\\)\|/);
			// "| a | b |" is framed: drop the empty cells at both ends, but only
			// when the line has both, so "| Front | Rear" keeps its empty first cell.
			const trimmed = line.trim();
			if (trimmed.length > 1 && trimmed.startsWith('|') && trimmed.endsWith('|')) {
				cells.shift();
				cells.pop();
			}
			return cells.map((c) => c.trim().replaceAll('\\|', '|'));
		});
	if (!rows.length) return { columns: [], rows: [] };
	const width = Math.max(...rows.map((r) => r.length));
	const pad = (r: string[]) => [...r, ...Array<string>(width - r.length).fill('')];
	return { columns: pad(rows[0]), rows: rows.slice(1).map(pad) };
}

export function formatTable(columns: string[], rows: string[][]): string {
	return [columns, ...rows]
		.map((r) => r.map((c) => c.replaceAll('|', '\\|')).join(' | '))
		.join('\n');
}

export function parseTags(text: string): string[] {
	const seen = new Set<string>();
	return text
		.split(',')
		.map((t) => t.trim())
		.filter((t) => {
			const key = t.toLowerCase();
			if (!t || seen.has(key)) return false;
			seen.add(key);
			return true;
		});
}

// ---- Order

/** Blocks in reading order: by section order (unsorted last), then by their own order. */
export function sortBlocks(blocks: Block[], sections: NotebookSection[]): Block[] {
	const rank = new Map(sections.map((s) => [s.id, s.order]));
	const sectionRank = (b: Block) =>
		b.sectionId === null
			? Number.MAX_SAFE_INTEGER
			: (rank.get(b.sectionId) ?? Number.MAX_SAFE_INTEGER);
	return [...blocks].sort((a, b) => sectionRank(a) - sectionRank(b) || a.order - b.order);
}

// ---- Search

/** Lower case, without accents, so "liquido" finds "Líquido". */
export function fold(text: string): string {
	return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Everything searchable in a block, as one text. */
export function blockText(block: Block, blocks: Block[]): string {
	const parts: string[] = [block.title, ...block.tags];
	switch (block.type) {
		case 'value':
			parts.push(block.unit, ...block.values.flatMap((v) => [...v.conditions, v.value]));
			break;
		case 'table':
			parts.push(...block.columns, ...block.rows.flat());
			break;
		case 'steps':
			parts.push(...block.steps.map((s) => stepText(s.text, blocks)));
			break;
		case 'note':
			parts.push(block.text);
			break;
		case 'checklist':
			parts.push(...block.items.map((i) => i.text));
			break;
		case 'link':
			parts.push(block.url, block.note);
			break;
		case 'image':
			parts.push(block.caption);
			break;
		case 'manualPage':
			break;
	}
	return parts.join('\n');
}

export interface SearchResults {
	blocks: Block[];
	taskIds: string[];
	serviceIds: string[];
	partIds: string[];
	toolIds: string[];
}

/** Every word must appear somewhere in the item (in any order, any case, accents ignored). */
export function search(file: VehicleFile, query: string): SearchResults {
	const words = fold(query).split(/\s+/).filter(Boolean);
	const empty = { blocks: [], taskIds: [], serviceIds: [], partIds: [], toolIds: [] };
	if (!words.length) return empty;
	const matches = (text: string) => {
		const folded = fold(text);
		return words.every((w) => folded.includes(w));
	};
	const groupName = new Map(file.groups.map((g) => [g.id, g.name]));
	const taskName = new Map(file.tasks.map((t) => [t.id, t.name]));
	return {
		blocks: sortBlocks(file.blocks, file.sections).filter((b) =>
			matches(blockText(b, file.blocks))
		),
		taskIds: file.tasks
			.filter((t) => matches([t.name, t.notes, groupName.get(t.groupId ?? '') ?? ''].join('\n')))
			.map((t) => t.id),
		serviceIds: [...file.services]
			.sort((a, b) => b.date.localeCompare(a.date))
			// A record is also found by the tasks it covered, as most records have no title.
			.filter((s) =>
				matches(
					[s.title, s.notes, s.vendor ?? '', ...s.taskIds.map((id) => taskName.get(id) ?? '')].join(
						'\n'
					)
				)
			)
			.map((s) => s.id),
		// Part numbers also match without their spaces, dots and dashes: HF204 finds HF-204.
		partIds: [...file.parts]
			.sort((a, b) => a.name.localeCompare(b.name))
			.filter((p) =>
				matches([partText(p), ...p.partNumbers.map((n) => n.replace(/[\s.-]/g, ''))].join('\n'))
			)
			.map((p) => p.id),
		toolIds: [...file.tools]
			.sort((a, b) => a.name.localeCompare(b.name))
			.filter((t) => matches(toolText(t)))
			.map((t) => t.id)
	};
}
