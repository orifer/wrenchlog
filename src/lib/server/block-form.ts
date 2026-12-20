/** The add and edit block forms: reading them into a block, and a block back into form values. */

import {
	formatTable,
	formatValues,
	lines,
	parseTable,
	parseTags,
	parseValues
} from '../domain/notebook';
import {
	blockSchema,
	DIFFICULTIES,
	MAX_BLOCK_TITLE,
	MAX_TAGS,
	type Block,
	type BlockType,
	type StoredImage,
	type VehicleDocument
} from '../schemas/notebook';
import { findPage, pageLabel } from '../domain/page-labels';
import type { VehicleFile } from '../schemas/vehicle';
import type { readForm } from './form';
import { ImageError, saveImage } from './images';
import { newId } from './vehicles';
import { formatNumber } from '../format.js';

type Form = ReturnType<typeof readForm>;

export const NEW_SECTION = '__new';

/** Types that can be added by hand so far. */
export const EDITABLE_TYPES = [
	'value',
	'table',
	'steps',
	'note',
	'checklist',
	'link',
	'image',
	'manualPage'
] as const;
export type EditableType = (typeof EDITABLE_TYPES)[number];

export function isEditable(type: string): type is EditableType {
	return (EDITABLE_TYPES as readonly string[]).includes(type);
}

const TITLE_REQUIRED: readonly BlockType[] = ['value', 'table', 'steps', 'checklist'];

export interface BlockFields {
	section: string;
	newSection?: string;
	taskIds: string[];
	/** The manual page it was taken from, when added from the viewer. */
	source?: { documentId: string; page: number };
	/** Everything of the block except id, section, order and timestamps. */
	content: Record<string, unknown>;
}

/** Reads the form. Problems are recorded on `f`; check f.ok() before using the result. */
export function readBlockFields(
	f: Form,
	type: EditableType,
	previous?: Block,
	documents: VehicleDocument[] = []
): BlockFields {
	const title =
		f.text('title', {
			label: 'a title',
			required: TITLE_REQUIRED.includes(type),
			max: MAX_BLOCK_TITLE
		}) ?? '';
	const tags = parseTags(f.text('tags', { label: 'the tags', max: 1000 }) ?? '');
	if (tags.length > MAX_TAGS) f.fail('tags', `Use at most ${MAX_TAGS} tags`);
	if (tags.some((t) => t.length > 40)) f.fail('tags', 'A tag can be at most 40 characters');

	const section = f.text('section', { label: 'the section', max: 64 }) ?? '';
	const newSection =
		section === NEW_SECTION
			? f.text('newSection', { label: 'a name for the new section', required: true, max: 80 })
			: undefined;

	const content: Record<string, unknown> = { type, title, tags, pinned: f.bool('pinned') };

	switch (type) {
		case 'value': {
			const unit = f.text('unit', { label: 'the unit', max: 20 }) ?? '';
			const values = parseValues(
				f.text('values', { label: 'a value', required: true, max: 5000 }) ?? ''
			);
			if (values.length > 50) f.fail('values', 'Use at most 50 lines');
			if (values.some((v) => v.value.length > 60 || v.conditions.some((c) => c.length > 60)))
				f.fail('values', 'Keep each value and condition under 60 characters');
			if (values.some((v) => v.conditions.length > 10))
				f.fail('values', 'Use at most 10 conditions on a line');
			Object.assign(content, { unit, values });
			break;
		}
		case 'table': {
			const raw =
				f.text('table', { label: 'the table', required: true, max: 60_000, keepIndent: true }) ??
				'';
			const { columns, rows } = parseTable(raw);
			if (raw && !columns.length) f.fail('table', 'Enter the column names on the first line');
			if (columns.length > 20) f.fail('table', 'Use at most 20 columns');
			if (rows.length > 300) f.fail('table', 'Use at most 300 rows');
			if (columns.some((c) => c.length > 80))
				f.fail('table', 'Keep each column name under 80 characters');
			else if ([columns, ...rows].flat().some((c) => c.length > 200))
				f.fail('table', 'Keep each cell under 200 characters');
			Object.assign(content, { columns, rows });
			break;
		}
		case 'steps': {
			const raw = f.text('steps', { label: 'the steps', required: true, max: 100_000 }) ?? '';
			const previousImages =
				previous?.type === 'steps'
					? new Map(previous.steps.map((s) => [s.text, s.imageIds]))
					: new Map<string, string[]>();
			// "1. Loosen the nut" and "Loosen the nut" are the same step: numbers are added on display.
			const steps = lines(raw)
				.map((line) => line.replace(/^\d+[.)]\s+/, ''))
				.map((text) => ({ text, imageIds: previousImages.get(text) ?? [] }));
			if (steps.length > 100) f.fail('steps', 'Use at most 100 steps');
			if (steps.some((s) => s.text.length > 2000))
				f.fail('steps', `Keep each step under ${formatNumber(2000)} characters`);
			const difficulty = f.choice('difficulty', ['', ...DIFFICULTIES] as const, '');
			const timeMinutes = f.whole('timeMinutes', { label: 'the time', min: 1, max: 100_000 });
			Object.assign(content, {
				steps,
				toolIds: previous?.type === 'steps' ? previous.toolIds : [],
				partIds: previous?.type === 'steps' ? previous.partIds : [],
				difficulty: difficulty || undefined,
				timeMinutes
			});
			break;
		}
		case 'note':
			content.text = f.text('text', { label: 'the note', required: true, max: 10_000 }) ?? '';
			break;
		case 'checklist': {
			const done = new Set(
				previous?.type === 'checklist'
					? previous.items.filter((i) => i.done).map((i) => i.text)
					: []
			);
			const items = lines(
				f.text('items', { label: 'the items', required: true, max: 60_000 }) ?? ''
			).map((text) => ({ text, done: done.has(text) }));
			if (items.length > 200) f.fail('items', 'Use at most 200 items');
			if (items.some((i) => i.text.length > 300))
				f.fail('items', 'Keep each item under 300 characters');
			content.items = items;
			break;
		}
		case 'link': {
			let url = f.text('url', { label: 'the web address', required: true, max: 2000 }) ?? '';
			if (url && !/^[a-z]+:/i.test(url)) url = `https://${url}`;
			if (url.length > 2000)
				f.fail('url', `Use a web address of at most ${formatNumber(2000)} characters`);
			if (url && !/^https?:\/\/[^\s]+$/i.test(url))
				f.fail('url', 'Use a web address starting with https://');
			Object.assign(content, { url, note: f.text('note', { label: 'the note', max: 500 }) ?? '' });
			break;
		}
		case 'manualPage': {
			const documentId = f.text('document', { label: 'the document', required: true, max: 64 });
			const document = documents.find((d) => d.id === documentId);
			if (documentId && !document) f.fail('document', 'Choose a document');
			const typed = f.text('page', { label: 'the page', required: true, max: 40 });
			const page =
				document && typed ? findPage(typed, document.pageLabels, document.pageCount) : undefined;
			if (document && typed && page === undefined)
				f.fail('page', `No such page in “${document.title}”`);
			Object.assign(content, { documentId, page });
			break;
		}
		case 'image':
			// The picture itself is uploaded separately (see withImage); editing keeps it unless replaced.
			Object.assign(content, {
				caption: f.text('caption', { label: 'the caption', max: 500 }) ?? '',
				imageId: previous?.type === 'image' ? previous.imageId : undefined
			});
			break;
	}

	return {
		section,
		newSection,
		taskIds: f.all('tasks'),
		source: readSource(f, type, documents),
		content
	};
}

/**
 * The page a block was taken from: hidden fields set when it's added from the
 * viewer. A document or page that isn't there is ignored, not an error: the
 * block is still worth keeping.
 */
function readSource(
	f: Form,
	type: EditableType,
	documents: VehicleDocument[]
): BlockFields['source'] {
	if (type === 'manualPage') return undefined; // It points at the page already.
	const documentId = f.text('sourceDocument', { label: 'the source', max: 64 });
	const page = Number(f.text('sourcePage', { label: 'the source page', max: 8 }));
	const document = documents.find((d) => d.id === documentId);
	if (!document || !Number.isInteger(page) || page < 1 || page > document.pageCount)
		return undefined;
	return { documentId: document.id, page };
}

/**
 * Applies the fields to a vehicle: creates the new section if asked, drops
 * links to tasks that don't exist, and returns the checked block.
 */
export function buildBlock(file: VehicleFile, fields: BlockFields, existing?: Block): Block {
	let sectionId: string | null = null;
	if (fields.section === NEW_SECTION && fields.newSection) {
		const name = fields.newSection;
		const same = file.sections.find((s) => s.name.toLowerCase() === name.toLowerCase());
		if (same) sectionId = same.id;
		else {
			sectionId = newId();
			file.sections.push({
				id: sectionId,
				name,
				order: Math.max(-1, ...file.sections.map((s) => s.order)) + 1
			});
		}
	} else if (file.sections.some((s) => s.id === fields.section)) {
		sectionId = fields.section;
	}

	const taskIds = new Set(file.tasks.map((t) => t.id));
	const now = new Date().toISOString();
	const keepOrder = existing && existing.sectionId === sectionId;
	const order = keepOrder
		? existing.order
		: Math.max(-1, ...file.blocks.filter((b) => b.sectionId === sectionId).map((b) => b.order)) + 1;

	return blockSchema.parse({
		...fields.content,
		id: existing?.id ?? newId(),
		sectionId,
		order,
		taskIds: [...new Set(fields.taskIds)].filter((id) => taskIds.has(id)),
		source: fields.source ?? existing?.source,
		packRef: existing?.packRef,
		createdAt: existing?.createdAt ?? now,
		updatedAt: now
	});
}

/** A block as form values, to edit it. */
export function blockValues(
	block: Block,
	documents: VehicleDocument[] = []
): Record<string, string> {
	const values: Record<string, string> = {
		title: block.title,
		tags: block.tags.join(', '),
		section: block.sectionId ?? '',
		pinned: block.pinned ? 'on' : ''
	};
	switch (block.type) {
		case 'value':
			values.unit = block.unit;
			values.values = formatValues(block.values);
			break;
		case 'table':
			values.table = formatTable(block.columns, block.rows);
			break;
		case 'steps':
			values.steps = block.steps.map((s) => s.text).join('\n');
			values.difficulty = block.difficulty ?? '';
			values.timeMinutes = block.timeMinutes ? String(block.timeMinutes) : '';
			break;
		case 'note':
			values.text = block.text;
			break;
		case 'checklist':
			values.items = block.items.map((i) => i.text).join('\n');
			break;
		case 'link':
			values.url = block.url;
			values.note = block.note;
			break;
		case 'image':
			values.caption = block.caption;
			break;
		case 'manualPage':
			values.document = block.documentId;
			// As the printed number when there is one, which is what's typed back.
			values.page = pageLabel(
				block.page,
				documents.find((d) => d.id === block.documentId)?.pageLabels ?? []
			);
			break;
	}
	return values;
}

/**
 * For image blocks: stores an uploaded picture and puts it in the block. A new
 * block needs one; an edited block keeps its picture when none is chosen.
 * Returns the stored image to add to the vehicle file, if any.
 */
export async function withImage(
	slug: string,
	form: FormData,
	f: Form,
	fields: BlockFields
): Promise<StoredImage | undefined> {
	if (fields.content.type !== 'image') return undefined;
	const upload = form.get('image');
	const chosen = upload instanceof File && upload.size > 0;
	if (!chosen) {
		if (!fields.content.imageId) f.fail('image', 'Choose a photo or picture');
		return undefined;
	}
	if (!f.ok()) return undefined;
	try {
		const image = await saveImage(slug, new Uint8Array(await upload.arrayBuffer()));
		fields.content.imageId = image.id;
		return image;
	} catch (error) {
		if (error instanceof ImageError) {
			f.fail('image', error.message);
			return undefined;
		}
		throw error;
	}
}
