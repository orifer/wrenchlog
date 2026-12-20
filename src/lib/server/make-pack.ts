/**
 * Making a pack from a vehicle: its schedule, notebook, parts and tools, to
 * share with other owners of the model. Built from an allow-list of fields,
 * so nothing about this vehicle's life goes in: no history, odometer,
 * costs, tyres or batteries, no baselines, prices, plate or VIN, and no
 * manual PDFs (only their titles and fingerprints, so a receiver's own copy
 * is matched). Pictures go in only when asked: crops of a manual belong to
 * its publisher.
 */

import type { Block } from '../schemas/notebook';
import type { VehicleFile } from '../schemas/vehicle';
import { PACK_FORMAT, PACK_VERSION } from './packs';

const REFERENCE = /\{\{value:([A-Za-z0-9_-]{1,64})\}\}/g;
/** Pack ids: letters, digits, - and _, as readPack checks. */
const PACK_ID = /^[A-Za-z0-9_-]{1,64}$/;

export interface MakePackOptions {
	name: string;
	description?: string;
	/** Put the notebook's pictures in. */
	pictures?: boolean;
	/** The bytes of a stored picture, when pictures go in. */
	readImage?: (id: string) => Promise<Uint8Array | undefined>;
}

/** "Example Roadster 900" → "example-roadster-900". */
export function packId(name: string): string {
	const slug = name
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 56)
		.replace(/-+$/, '');
	return slug || 'pack';
}

/**
 * Ids in the pack: an item that came from a pack keeps that pack's id, so a
 * vehicle with the first pack sees the same items; otherwise its own id.
 */
function idsFor(items: { id: string; packRef?: { itemId: string } }[]): Map<string, string> {
	const out = new Map<string, string>();
	const used = new Set<string>();
	for (const item of items) {
		const wanted = item.packRef?.itemId;
		if (!wanted || !PACK_ID.test(wanted) || used.has(wanted)) continue;
		out.set(item.id, wanted);
		used.add(wanted);
	}
	for (const item of items) {
		if (out.has(item.id)) continue;
		let id = item.id;
		for (let n = 2; used.has(id); n++) id = `${item.id.slice(0, 56)}-${n}`;
		out.set(item.id, id);
		used.add(id);
	}
	return out;
}

const keep = (ids: string[], map: Map<string, string>) =>
	ids.flatMap((id) => (map.has(id) ? [map.get(id)!] : []));

export async function makePack(file: VehicleFile, options: MakePackOptions) {
	const tasks = file.tasks.filter((t) => t.active);
	const taskIds = idsFor(tasks);
	const groupIds = idsFor(file.groups);
	const sectionIds = idsFor(file.sections);
	const documentIds = new Map(file.documents.map((d) => [d.id, d.id]));

	const pictures = options.pictures === true && options.readImage !== undefined;
	const blocks = [...file.blocks]
		.filter((b) => pictures || b.type !== 'image')
		.sort((a, b) => a.order - b.order);
	const blockIds = idsFor(blocks);
	const valueIds = new Set(blocks.filter((b) => b.type === 'value').map((b) => blockIds.get(b.id)));

	// Pictures the blocks use, read once each.
	const images: { id: string; data: string }[] = [];
	const imageIds = new Set<string>();
	if (pictures) {
		const wanted = new Set<string>();
		for (const b of blocks) {
			if (b.type === 'image') wanted.add(b.imageId);
			if (b.type === 'steps') for (const s of b.steps) for (const i of s.imageIds) wanted.add(i);
		}
		for (const id of wanted) {
			const bytes = await options.readImage!(id);
			if (!bytes) continue;
			images.push({ id, data: Buffer.from(bytes).toString('base64') });
			imageIds.add(id);
		}
	}

	const usedGroups = new Set(tasks.flatMap((t) => (t.groupId ? [t.groupId] : [])));

	return {
		format: PACK_FORMAT,
		formatVersion: PACK_VERSION,
		pack: {
			id: packId(options.name),
			name: options.name.trim().slice(0, 120),
			version: '1',
			description: (options.description ?? '').trim().slice(0, 2000)
		},
		documents: file.documents.map((d) => ({
			id: d.id,
			title: d.title,
			fingerprint: d.fingerprint,
			pageLabels: d.pageLabels
		})),
		groups: [...file.groups]
			.filter((g) => usedGroups.has(g.id))
			.sort((a, b) => a.order - b.order)
			.map((g) => ({ id: groupIds.get(g.id)!, name: g.name })),
		tasks: [...tasks]
			.sort((a, b) => a.order - b.order)
			.map((t) => ({
				id: taskIds.get(t.id)!,
				groupId: t.groupId && groupIds.has(t.groupId) ? groupIds.get(t.groupId)! : null,
				name: t.name,
				intervalKm: t.intervalKm,
				intervalMonths: t.intervalMonths,
				notes: t.notes
			})),
		sections: [...file.sections]
			.sort((a, b) => a.order - b.order)
			.map((s) => ({ id: sectionIds.get(s.id)!, name: s.name })),
		blocks: blocks.flatMap((b) => {
			const out = packBlock(b, {
				id: blockIds.get(b.id)!,
				sectionId: b.sectionId ? (sectionIds.get(b.sectionId) ?? null) : null,
				taskIds: keep(b.taskIds, taskIds),
				source:
					b.source && documentIds.has(b.source.documentId)
						? { documentId: b.source.documentId, page: b.source.page }
						: undefined
			});
			if (!out) return [];
			if (out.type === 'steps') {
				out.steps = out.steps.map((s) => ({
					text: s.text.replace(REFERENCE, (match, ref: string) => {
						const id = blockIds.get(ref);
						// A value block since deleted: say so instead of a broken reference.
						return id && valueIds.has(id) ? `{{value:${id}}}` : '(value not in this pack)';
					}),
					imageIds: s.imageIds.filter((i) => imageIds.has(i))
				}));
			}
			if (out.type === 'image' && !imageIds.has(out.imageId)) return [];
			if (out.type === 'manualPage' && !documentIds.has(out.documentId)) return [];
			return [out];
		}),
		parts: file.parts.map((p) => ({
			id: p.id,
			name: p.name,
			partNumbers: p.partNumbers,
			quantity: p.quantity,
			links: p.links,
			notes: p.notes,
			taskIds: keep(p.taskIds, taskIds)
		})),
		// Whether you have a tool says nothing about whether they do.
		tools: file.tools.map((t) => ({
			id: t.id,
			name: t.name,
			owned: false,
			links: t.links,
			notes: t.notes,
			taskIds: keep(t.taskIds, taskIds)
		})),
		images
	};
}

/** A block's content for a pack: its own fields, without place, pin, dates or pack link. */
function packBlock(
	b: Block,
	common: {
		id: string;
		sectionId: string | null;
		taskIds: string[];
		source?: { documentId: string; page: number };
	}
) {
	const base = { ...common, title: b.title, tags: b.tags };
	switch (b.type) {
		case 'value':
			return { ...base, type: b.type, unit: b.unit, values: b.values };
		case 'table':
			return { ...base, type: b.type, columns: b.columns, rows: b.rows };
		case 'steps':
			// Tools and parts on steps can't be in a pack yet: the task links carry them.
			return {
				...base,
				type: b.type,
				steps: b.steps,
				difficulty: b.difficulty,
				timeMinutes: b.timeMinutes
			};
		case 'note':
			return { ...base, type: b.type, text: b.text };
		case 'checklist':
			// Ticks are this vehicle's: everything starts unticked.
			return { ...base, type: b.type, items: b.items.map((i) => ({ text: i.text })) };
		case 'link':
			return { ...base, type: b.type, url: b.url, note: b.note };
		case 'manualPage':
			return { ...base, type: b.type, documentId: b.documentId, page: b.page };
		case 'image':
			return { ...base, type: b.type, imageId: b.imageId, caption: b.caption };
	}
}
