/**
 * Packs: notebook content and maintenance tasks for a model of vehicle, made
 * by hand, by a script or with an AI assistant, and imported into a vehicle
 * through a preview. See docs/packs.md for the format.
 *
 * Items keep their pack id in `packRef`, so a newer pack updates them instead
 * of adding copies. `importedHash` holds two hashes, "<pack>:<copy>": the pack
 * item as imported, and the vehicle's copy as written then (an import can
 * change things, e.g. drop a link to a PDF that isn't uploaded). Both are
 * worked out in the pack's terms (pack ids, picture contents):
 *   pack item hash = <pack>      → nothing new in the pack
 *   vehicle copy hash = <copy>   → not edited here: update it
 *   both differ                  → edited here and in the pack: you choose
 */

import { createHash } from 'node:crypto';
import { z } from 'zod';
import { valueSummary } from '../domain/notebook';
import {
	blockSchema,
	notebookSectionSchema,
	pageLabelSchema,
	type Block,
	type StoredImage
} from '../schemas/notebook';
import {
	partSchema,
	taskGroupSchema,
	taskSchema,
	toolSchema,
	type Part,
	type Task,
	type Tool,
	type VehicleFile
} from '../schemas/vehicle';
import { checkImage, ImageError, MAX_IMAGE_BYTES } from './images';
import { newId } from './vehicles';

export const PACK_FORMAT = 'wrenchlog-pack';
/** 2: parts and tools. */
export const PACK_VERSION = 2;

export class PackError extends Error {}

const id = z
	.string()
	.min(1)
	.max(64)
	.regex(/^[A-Za-z0-9_-]+$/, 'Use letters, digits, - and _ only');

const packFileSchema = z.object({
	format: z.literal(PACK_FORMAT),
	formatVersion: z.number().int(),
	pack: z.object({
		id,
		name: z.string().trim().min(1).max(120),
		version: z.string().trim().max(40).default(''),
		description: z.string().trim().max(2000).default('')
	}),
	documents: z
		.array(
			z.object({
				id,
				title: z.string().trim().min(1).max(160),
				fingerprint: z.string().regex(/^[a-f0-9]{64}$/, 'Use the SHA-256 of the PDF, in hex'),
				pageLabels: z.array(pageLabelSchema).max(500).default([])
			})
		)
		.max(50)
		.default([]),
	groups: z
		.array(z.object({ id, name: z.string() }))
		.max(200)
		.default([]),
	tasks: z.array(z.record(z.string(), z.unknown())).max(500).default([]),
	sections: z
		.array(z.object({ id, name: z.string() }))
		.max(200)
		.default([]),
	blocks: z.array(z.record(z.string(), z.unknown())).max(2000).default([]),
	parts: z.array(z.record(z.string(), z.unknown())).max(500).default([]),
	tools: z.array(z.record(z.string(), z.unknown())).max(500).default([]),
	images: z
		.array(z.object({ id, data: z.string() }))
		.max(500)
		.default([])
});

export type PackTask = Pick<Task, 'id' | 'name' | 'intervalKm' | 'intervalMonths' | 'notes'> & {
	groupId: string | null;
};

export interface PackImage {
	id: string;
	bytes: Buffer;
	mediaType: StoredImage['mediaType'];
	sha: string;
}

export interface Pack {
	id: string;
	name: string;
	version: string;
	description: string;
	documents: {
		id: string;
		title: string;
		fingerprint: string;
		pageLabels: VehicleFile['documents'][number]['pageLabels'];
	}[];
	groups: { id: string; name: string }[];
	tasks: PackTask[];
	sections: { id: string; name: string }[];
	/** In the pack's terms: ids refer to the pack's sections, tasks, documents and images. */
	blocks: Block[];
	/** taskIds refer to the pack's tasks. */
	parts: Part[];
	tools: Tool[];
	images: PackImage[];
}

const PLACEHOLDER_TIME = '2000-01-01T00:00:00.000Z';
const REFERENCE = /\{\{value:([A-Za-z0-9_-]{1,64})\}\}/g;

const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex');

function where(error: z.ZodError): string {
	const issue = error.issues[0];
	const path = issue.path.join('.');
	return `${path ? `${path}: ` : ''}${issue.message}`;
}

function unique(list: { id: string }[], what: string) {
	const seen = new Set<string>();
	for (const item of list) {
		if (seen.has(item.id))
			throw new PackError(`The pack has two ${what} with the id “${item.id}”.`);
		seen.add(item.id);
	}
}

/** Reads and checks a pack file. Throws PackError with a message for the person importing. */
export function readPack(text: string): Pack {
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		throw new PackError("This isn't a Wrenchlog pack: it can't be read as JSON.");
	}
	const format = (data as { format?: unknown } | null)?.format;
	if (format === 'wrenchlog-vehicle')
		throw new PackError(
			'This is a vehicle file, not a pack. Import it from the garage: Add vehicle, then Import.'
		);
	if (format !== PACK_FORMAT) throw new PackError("This isn't a Wrenchlog pack.");
	const parsed = packFileSchema.safeParse(data);
	if (!parsed.success) throw new PackError(`The pack can't be read: ${where(parsed.error)}.`);
	const raw = parsed.data;
	if (raw.formatVersion > PACK_VERSION)
		throw new PackError(
			'This pack was made for a newer version of Wrenchlog. Update this installation, then import it again.'
		);

	const groups = raw.groups.map((g, i) => {
		const r = taskGroupSchema.safeParse({ ...g, order: i });
		if (!r.success) throw new PackError(`Task group “${g.id}”: ${where(r.error)}.`);
		return { id: g.id, name: r.data.name };
	});
	const sections = raw.sections.map((s, i) => {
		const r = notebookSectionSchema.safeParse({ ...s, order: i });
		if (!r.success) throw new PackError(`Section “${s.id}”: ${where(r.error)}.`);
		return { id: s.id, name: r.data.name };
	});
	const tasks: PackTask[] = raw.tasks.map((t, i) => {
		const r = taskSchema.safeParse({
			...t,
			groupId: t.groupId ?? null,
			order: i,
			packRef: undefined
		});
		const name = typeof t.id === 'string' ? t.id : `number ${i + 1}`;
		if (!r.success) throw new PackError(`Task “${name}”: ${where(r.error)}.`);
		const { id, groupId, name: taskName, intervalKm, intervalMonths, notes } = r.data;
		return { id, groupId, name: taskName, intervalKm, intervalMonths, notes };
	});
	const blocks = raw.blocks.map((b, i) => {
		const r = blockSchema.safeParse({
			...b,
			sectionId: b.sectionId ?? null,
			order: i,
			pinned: false,
			packRef: undefined,
			createdAt: PLACEHOLDER_TIME,
			updatedAt: PLACEHOLDER_TIME
		});
		const name = typeof b.id === 'string' ? b.id : `number ${i + 1}`;
		if (!r.success) throw new PackError(`Block “${name}”: ${where(r.error)}.`);
		return r.data;
	});
	const parts = raw.parts.map((p, i) => {
		const r = partSchema.safeParse(p);
		const name = typeof p.id === 'string' ? p.id : `number ${i + 1}`;
		if (!r.success) throw new PackError(`Part “${name}”: ${where(r.error)}.`);
		return r.data;
	});
	const tools = raw.tools.map((t, i) => {
		const r = toolSchema.safeParse(t);
		const name = typeof t.id === 'string' ? t.id : `number ${i + 1}`;
		if (!r.success) throw new PackError(`Tool “${name}”: ${where(r.error)}.`);
		return r.data;
	});
	const images = raw.images.map((img): PackImage => {
		const bytes = Buffer.from(img.data, 'base64');
		if (bytes.length > MAX_IMAGE_BYTES)
			throw new PackError(`Picture “${img.id}” is too large (15 MB at most).`);
		try {
			return { id: img.id, bytes, mediaType: checkImage(bytes), sha: sha256(bytes) };
		} catch (error) {
			if (error instanceof ImageError)
				throw new PackError(`Picture “${img.id}” isn't a JPEG, PNG or WebP picture.`);
			throw error;
		}
	});

	unique(raw.documents, 'documents');
	unique(groups, 'task groups');
	unique(tasks, 'tasks');
	unique(sections, 'sections');
	unique(blocks, 'blocks');
	unique(images, 'pictures');
	unique(parts, 'parts');
	unique(tools, 'tools');

	// Every reference must point inside the pack.
	const has = (list: { id: string }[]) => new Set(list.map((x) => x.id));
	const groupIds = has(groups);
	const taskIds = has(tasks);
	const sectionIds = has(sections);
	const documentIds = has(raw.documents);
	const imageIds = has(images);
	const valueIds = new Set(blocks.filter((b) => b.type === 'value').map((b) => b.id));
	const missing = (what: string, ref: string, owner: string) =>
		new PackError(`${owner} refers to ${what} “${ref}”, which isn't in the pack.`);
	for (const t of tasks)
		if (t.groupId && !groupIds.has(t.groupId))
			throw missing('task group', t.groupId, `Task “${t.id}”`);
	for (const p of parts)
		for (const t of p.taskIds) if (!taskIds.has(t)) throw missing('task', t, `Part “${p.id}”`);
	for (const p of tools)
		for (const t of p.taskIds) if (!taskIds.has(t)) throw missing('task', t, `Tool “${p.id}”`);
	for (const b of blocks) {
		const owner = `Block “${b.id}”`;
		if (b.sectionId && !sectionIds.has(b.sectionId)) throw missing('section', b.sectionId, owner);
		for (const t of b.taskIds) if (!taskIds.has(t)) throw missing('task', t, owner);
		if (b.source && !documentIds.has(b.source.documentId))
			throw missing('document', b.source.documentId, owner);
		if (b.type === 'manualPage' && !documentIds.has(b.documentId))
			throw missing('document', b.documentId, owner);
		if (b.type === 'image' && !imageIds.has(b.imageId)) throw missing('picture', b.imageId, owner);
		if (b.type === 'steps') {
			if (b.toolIds.length || b.partIds.length)
				throw new PackError(`${owner}: tools and parts can't be in a pack yet.`);
			for (const step of b.steps) {
				for (const img of step.imageIds)
					if (!imageIds.has(img)) throw missing('picture', img, owner);
				for (const [, ref] of step.text.matchAll(REFERENCE))
					if (!valueIds.has(ref)) throw missing('value block', ref, owner);
			}
		}
	}

	return {
		...raw.pack,
		documents: raw.documents,
		groups,
		tasks,
		sections,
		blocks,
		parts,
		tools,
		images
	};
}

// ---- Comparing items

/** How ids are written in a hash: the pack's ids, or picture contents. */
interface Terms {
	document: (id: string) => string;
	image: (id: string) => string;
	value: (id: string) => string;
}

function stable(value: unknown): string {
	if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
	if (value && typeof value === 'object')
		return `{${Object.keys(value)
			.sort()
			.filter((k) => (value as Record<string, unknown>)[k] !== undefined)
			.map((k) => `${JSON.stringify(k)}:${stable((value as Record<string, unknown>)[k])}`)
			.join(',')}}`;
	return JSON.stringify(value);
}

const hashOf = (value: unknown) => sha256(stable(value)).slice(0, 32);

/** Your copy counts as edited: a linked task that kept your own interval. */
const EDITED = 'edited';

function splitHash(stored: string): { pack: string; copy: string } {
	const [pack, copy = pack] = stored.split(':');
	return { pack, copy };
}

/**
 * A block's content, without what belongs to the vehicle (its place, pin, task
 * links, ticks and dates), with references written in the pack's terms.
 */
/** What belongs to the vehicle, not to the content: left out when comparing. */
const OWN_FIELDS = [
	'id',
	'sectionId',
	'order',
	'pinned',
	'taskIds',
	'packRef',
	'createdAt',
	'updatedAt'
];

export function blockHash(block: Block, terms: Terms): string {
	const c: Record<string, unknown> = { ...block };
	for (const key of OWN_FIELDS) delete c[key];

	if (block.source)
		c.source = { document: terms.document(block.source.documentId), page: block.source.page };
	if (block.type === 'manualPage') c.documentId = terms.document(block.documentId);
	if (block.type === 'image') c.imageId = terms.image(block.imageId);
	if (block.type === 'checklist') c.items = block.items.map((i) => i.text);
	if (block.type === 'steps')
		c.steps = block.steps.map((s) => ({
			text: s.text.replace(REFERENCE, (_, ref: string) => `{{value:${terms.value(ref)}}}`),
			imageIds: s.imageIds.map(terms.image)
		}));
	return hashOf(c);
}

export function taskHash(
	task: Pick<Task, 'name' | 'intervalKm' | 'intervalMonths' | 'notes'>
): string {
	return hashOf({
		name: task.name,
		intervalKm: task.intervalKm,
		intervalMonths: task.intervalMonths,
		notes: task.notes
	});
}

const packTerms = (pack: Pack): Terms => {
	const shas = new Map(pack.images.map((i) => [i.id, i.sha]));
	return { document: (d) => d, image: (i) => shas.get(i) ?? `missing:${i}`, value: (v) => v };
};

/** The vehicle's ids in the pack's terms. `imageShas` holds the SHA-256 of the vehicle's pictures. */
function vehicleTerms(file: VehicleFile, pack: Pack, imageShas: Map<string, string>): Terms {
	const byFingerprint = new Map(pack.documents.map((d) => [d.fingerprint, d.id]));
	const documents = new Map(file.documents.map((d) => [d.id, byFingerprint.get(d.fingerprint)]));
	const values = new Map(
		file.blocks.map((b) => [b.id, b.packRef?.packId === pack.id ? b.packRef.itemId : undefined])
	);
	return {
		document: (d) => documents.get(d) ?? `local:${d}`,
		image: (i) => imageShas.get(i) ?? `local:${i}`,
		value: (v) => values.get(v) ?? `local:${v}`
	};
}

// ---- The preview

/** A block in a few words, to compare two versions of it. */
export function summarize(block: Block): string {
	const head = '';
	const short = (t: string) => (t.length > 120 ? `${t.slice(0, 119)}…` : t);
	switch (block.type) {
		case 'value':
			return head + valueSummary(block);
		case 'table':
			return `${head}${block.rows.map((r) => r.join(' / ')).join('; ')}`.slice(0, 160);
		case 'steps':
			return `${head}${block.steps.length} steps. ${short(block.steps.map((s) => s.text.replace(REFERENCE, '…')).join(' '))}`;
		case 'note':
			return head + short(block.text);
		case 'checklist':
			return head + short(block.items.map((i) => i.text).join(', '));
		case 'link':
			return head + block.url;
		case 'manualPage':
			return `${head}page ${block.page}`;
		case 'image':
			return head + (block.caption || 'picture');
	}
}

export type Status = 'new' | 'update' | 'conflict' | 'same' | 'unavailable';

export interface BlockPlan {
	itemId: string;
	type: Block['type'];
	title: string;
	status: Status;
	localId?: string;
	/** Why it can't be imported (unavailable), e.g. the PDF it opens isn't here. */
	reason?: string;
	/** Short summaries to compare, for updates and conflicts. */
	yours?: string;
	theirs?: string;
}

export interface TaskPlan {
	itemId: string;
	name: string;
	status: Exclude<Status, 'unavailable'>;
	pack: Pick<Task, 'intervalKm' | 'intervalMonths'>;
	/** The vehicle's task it is (update, conflict, same) or most likely is (new: same or alike name). */
	localId?: string;
	/** New, and linked to `localId` only because the names are alike: worth a look. */
	guessed?: boolean;
	local?: Pick<Task, 'name' | 'intervalKm' | 'intervalMonths'>;
}

/**
 * A part or tool from the pack: new, or already in the vehicle with the same
 * name (then only the pack's task links are added to it).
 */
export interface ItemPlan {
	itemId: string;
	name: string;
	status: 'new' | 'same';
	localId?: string;
	price?: number;
	links: number;
	/** A tool to buy. */
	wishlist: boolean;
}

export interface Plan {
	pack: Pick<Pack, 'id' | 'name' | 'version' | 'description'>;
	parts: ItemPlan[];
	tools: ItemPlan[];
	documents: { itemId: string; title: string; localId?: string; addLabels: boolean }[];
	blocks: BlockPlan[];
	tasks: TaskPlan[];
	/** Tasks of the vehicle that a new pack task can be linked to: those not from a pack. */
	freeTasks: { id: string; name: string }[];
}

/** Ids of the vehicle's pictures used by blocks from this pack: their contents are compared. */
export function packImageIds(file: VehicleFile, packId: string): string[] {
	const ids = new Set<string>();
	for (const b of file.blocks) {
		if (b.packRef?.packId !== packId) continue;
		if (b.type === 'image') ids.add(b.imageId);
		if (b.type === 'steps') for (const s of b.steps) for (const i of s.imageIds) ids.add(i);
	}
	return [...ids];
}

const normal = (s: string) => s.trim().toLowerCase();

/** Words that say what to do rather than what to: "renew", "check"… */
const ACTION_WORDS = new Set(
	'a an and the of for to with renew renewal replace replacement change check inspect inspection service adjust'.split(
		' '
	)
);
const SIDES = [
	['front', 'rear'],
	['left', 'right']
];

/** The words that name the thing: "Engine oil and filter – renew" → engine, oil, filter. */
function nameWords(name: string): Set<string> {
	return new Set(
		name
			.normalize('NFD')
			.replace(/\p{M}/gu, '')
			.toLowerCase()
			.split(/[^\p{L}\p{N}]+/u)
			.filter((w) => w && !ACTION_WORDS.has(w))
			// "pads" and "pad", "plugs" and "plug".
			.map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
	);
}

/**
 * How alike two task names are, 0 to 1: the share of words they have in
 * common, when one's words hold all of the other's. Front against rear, or
 * left against right, is never alike.
 */
export function nameLikeness(a: string, b: string): number {
	const x = nameWords(a);
	const y = nameWords(b);
	if (!x.size || !y.size) return 0;
	for (const [one, other] of SIDES)
		if ((x.has(one) && y.has(other)) || (x.has(other) && y.has(one))) return 0;
	const [small, big] = x.size <= y.size ? [x, y] : [y, x];
	if (![...small].every((w) => big.has(w))) return 0;
	return small.size / big.size;
}

/** Alike enough to suggest: the same words, or all but one of three. */
const ALIKE = 2 / 3;

export function planImport(file: VehicleFile, pack: Pack, imageShas: Map<string, string>): Plan {
	const ours = packTerms(pack);
	const theirs = vehicleTerms(file, pack, imageShas);
	const documents = pack.documents.map((d) => {
		const local = file.documents.find((l) => l.fingerprint === d.fingerprint);
		return {
			itemId: d.id,
			title: d.title,
			localId: local?.id,
			addLabels: !!local && local.pageLabels.length === 0 && d.pageLabels.length > 0
		};
	});
	const haveDocument = new Set(documents.filter((d) => d.localId).map((d) => d.itemId));

	const status = (
		packHash: string,
		local: { packRef?: { importedHash: string } } | undefined,
		localHash: string | undefined
	): Status => {
		if (!local?.packRef || localHash === undefined) return 'new';
		const was = splitHash(local.packRef.importedHash);
		if (packHash === was.pack) return 'same';
		return localHash === was.copy ? 'update' : 'conflict';
	};

	const blocks = pack.blocks.map((b): BlockPlan => {
		const local = file.blocks.find(
			(l) => l.packRef?.packId === pack.id && l.packRef.itemId === b.id
		);
		const plan: BlockPlan = {
			itemId: b.id,
			type: b.type,
			title: b.title || (b.type === 'image' ? b.caption : '') || b.id,
			status: status(blockHash(b, ours), local, local && blockHash(local, theirs)),
			localId: local?.id
		};
		if (local && (plan.status === 'update' || plan.status === 'conflict')) {
			plan.yours = summarize(local);
			plan.theirs = summarize(b);
		}
		if (b.type === 'manualPage' && !haveDocument.has(b.documentId) && plan.status !== 'same') {
			plan.status = 'unavailable';
			plan.reason = `Opens “${pack.documents.find((d) => d.id === b.documentId)?.title}”, which isn't uploaded to this vehicle`;
		}
		return plan;
	});

	const linked = new Set(file.tasks.filter((t) => t.packRef?.packId === pack.id).map((t) => t.id));
	const free = file.tasks.filter((l) => !linked.has(l.id) && !l.packRef);
	// Your task with the same name, or else the one clearly alike: one pack
	// task for one of yours, and none where two are equally close.
	const matched = new Map<string, { id: string; guessed: boolean }>();
	const claimed = new Set<string>();
	for (const t of pack.tasks) {
		if (file.tasks.some((l) => l.packRef?.packId === pack.id && l.packRef.itemId === t.id))
			continue;
		const same = free.find((l) => !claimed.has(l.id) && normal(l.name) === normal(t.name));
		if (same) {
			matched.set(t.id, { id: same.id, guessed: false });
			claimed.add(same.id);
		}
	}
	const best = <T>(items: T[], score: (item: T) => number): T | undefined => {
		const scored = items.map((item) => ({ item, s: score(item) })).filter((x) => x.s >= ALIKE);
		const top = Math.max(0, ...scored.map((x) => x.s));
		const tops = scored.filter((x) => x.s === top);
		return tops.length === 1 ? tops[0].item : undefined;
	};
	const unmatched = pack.tasks.filter(
		(t) =>
			!matched.has(t.id) &&
			!file.tasks.some((l) => l.packRef?.packId === pack.id && l.packRef.itemId === t.id)
	);
	const open = free.filter((l) => !claimed.has(l.id));
	for (const t of unmatched) {
		const local = best(open, (l) => nameLikeness(l.name, t.name));
		// …and that task is closest to this pack task, not to another.
		if (local && best(unmatched, (o) => nameLikeness(local.name, o.name)) === t)
			matched.set(t.id, { id: local.id, guessed: true });
	}

	const tasks = pack.tasks.map((t): TaskPlan => {
		const match = matched.get(t.id);
		const local =
			file.tasks.find((l) => l.packRef?.packId === pack.id && l.packRef.itemId === t.id) ??
			(match && file.tasks.find((l) => l.id === match.id));
		const st = local?.packRef
			? (status(taskHash(t), local, taskHash(local)) as TaskPlan['status'])
			: 'new';
		return {
			itemId: t.id,
			name: t.name,
			status: st,
			pack: { intervalKm: t.intervalKm, intervalMonths: t.intervalMonths },
			localId: local?.id,
			guessed: !local?.packRef && match?.guessed ? true : undefined,
			local: local && {
				name: local.name,
				intervalKm: local.intervalKm,
				intervalMonths: local.intervalMonths
			}
		};
	});

	const itemPlan = (item: Part | Tool, list: { id: string; name: string }[]): ItemPlan => {
		const local = list.find((l) => normal(l.name) === normal(item.name));
		return {
			itemId: item.id,
			name: item.name,
			status: local ? 'same' : 'new',
			localId: local?.id,
			price: item.price,
			links: item.links.length,
			wishlist: 'owned' in item && !item.owned
		};
	};

	return {
		pack: { id: pack.id, name: pack.name, version: pack.version, description: pack.description },
		parts: pack.parts.map((p) => itemPlan(p, file.parts)),
		tools: pack.tools.map((t) => itemPlan(t, file.tools)),
		documents,
		blocks,
		tasks,
		freeTasks: file.tasks
			.filter((t) => !t.packRef)
			.sort((a, b) => a.order - b.order)
			.map((t) => ({ id: t.id, name: t.name }))
	};
}

// ---- Importing

export interface Choices {
	/** "block:<itemId>" and "task:<itemId>": new items to add, updates and conflicts to take from the pack. */
	take: Set<string>;
	/** New pack tasks: "new", "skip" or the id of the vehicle's task it is. */
	taskMap: Map<string, string>;
	/** New pack tasks linked to a vehicle task: take the pack's intervals too. */
	useIntervals: Set<string>;
}

/** What the preview starts with: everything new or updated, your version on conflicts. */
export function defaultChoices(plan: Plan): Choices {
	const take = new Set<string>();
	const taskMap = new Map<string, string>();
	for (const b of plan.blocks)
		if (b.status === 'new' || b.status === 'update') take.add(`block:${b.itemId}`);
	for (const p of plan.parts) if (p.status === 'new') take.add(`part:${p.itemId}`);
	for (const t of plan.tools) if (t.status === 'new') take.add(`tool:${t.itemId}`);
	for (const t of plan.tasks) {
		if (t.status === 'update') take.add(`task:${t.itemId}`);
		if (t.status === 'new') taskMap.set(t.itemId, t.localId ?? 'new');
	}
	return { take, taskMap, useIntervals: new Set() };
}

export interface Summary {
	added: number;
	updated: number;
	tasksAdded: number;
	tasksLinked: number;
	tasksUpdated: number;
	partsAdded: number;
	toolsAdded: number;
}

/**
 * Applies the choices to the vehicle file. The plan is worked out again here,
 * on the file as it is now. `storeImage` saves a picture and returns its entry.
 */
export async function applyImport(
	file: VehicleFile,
	pack: Pack,
	imageShas: Map<string, string>,
	choices: Choices,
	storeImage: (image: PackImage) => Promise<StoredImage>
): Promise<Summary> {
	const plan = planImport(file, pack, imageShas);
	const now = new Date().toISOString();
	const summary: Summary = {
		added: 0,
		updated: 0,
		tasksAdded: 0,
		tasksLinked: 0,
		tasksUpdated: 0,
		partsAdded: 0,
		toolsAdded: 0
	};
	const ours = packTerms(pack);

	const documentMap = new Map(
		plan.documents.filter((d) => d.localId).map((d) => [d.itemId, d.localId!])
	);
	for (const d of plan.documents) {
		const local = file.documents.find((l) => l.id === d.localId);
		const packDoc = pack.documents.find((p) => p.id === d.itemId)!;
		if (local && d.addLabels) local.pageLabels = packDoc.pageLabels;
	}

	// Sections and task groups: the one imported before, one with the same name, or a new one.
	const placeIn = <
		T extends {
			id: string;
			name: string;
			order: number;
			packRef?: { packId: string; itemId: string };
		}
	>(
		list: T[],
		item: { id: string; name: string },
		make: (o: Omit<T, never>) => T
	): string => {
		const found =
			list.find((x) => x.packRef?.packId === pack.id && x.packRef.itemId === item.id) ??
			list.find((x) => normal(x.name) === normal(item.name));
		if (found) return found.id;
		const created = make({
			id: newId(),
			name: item.name,
			order: Math.max(-1, ...list.map((x) => x.order)) + 1,
			packRef: { packId: pack.id, itemId: item.id, importedHash: '' }
		} as unknown as T);
		list.push(created);
		return created.id;
	};

	// Tasks first: blocks link to them.
	const taskMap = new Map<string, string>();
	for (const t of plan.tasks) {
		const packTask = pack.tasks.find((p) => p.id === t.itemId)!;
		const packHash = taskHash(packTask);
		// The copy's hash is filled in at the end, once everything is written.
		const ref = { packId: pack.id, itemId: t.itemId, importedHash: `${packHash}:` };
		if (t.status === 'new') {
			const choice = choices.taskMap.get(t.itemId) ?? 'new';
			if (choice === 'skip') continue;
			const existing = file.tasks.find((l) => l.id === choice && !l.packRef);
			if (existing) {
				existing.packRef = ref;
				if (choices.useIntervals.has(t.itemId)) {
					existing.intervalKm = packTask.intervalKm;
					existing.intervalMonths = packTask.intervalMonths;
				} else {
					// Your own interval: a change in a later pack asks first.
					ref.importedHash = `${packHash}:${EDITED}`;
				}
				taskMap.set(t.itemId, existing.id);
				summary.tasksLinked++;
				continue;
			}
			const group = packTask.groupId
				? pack.groups.find((g) => g.id === packTask.groupId)
				: undefined;
			const task = taskSchema.parse({
				id: newId(),
				groupId: group ? placeIn(file.groups, group, (g) => g) : null,
				name: packTask.name,
				intervalKm: packTask.intervalKm,
				intervalMonths: packTask.intervalMonths,
				notes: packTask.notes,
				order: Math.max(-1, ...file.tasks.map((x) => x.order)) + 1,
				packRef: ref
			});
			file.tasks.push(task);
			taskMap.set(t.itemId, task.id);
			summary.tasksAdded++;
			continue;
		}
		const local = file.tasks.find((l) => l.id === t.localId)!;
		taskMap.set(t.itemId, local.id);
		if (
			(t.status === 'update' || t.status === 'conflict') &&
			choices.take.has(`task:${t.itemId}`)
		) {
			Object.assign(local, {
				name: packTask.name,
				intervalKm: packTask.intervalKm,
				intervalMonths: packTask.intervalMonths,
				notes: packTask.notes,
				packRef: ref
			});
			summary.tasksUpdated++;
		}
	}

	// Parts and tools: new ones as chosen; for ones already here, the pack's task links.
	const mapTasks = (ids: string[]) => ids.flatMap((t) => taskMap.get(t) ?? []);
	const addItems = <T extends Part | Tool>(
		plans: ItemPlan[],
		packItems: T[],
		list: T[],
		kind: 'part' | 'tool'
	): number => {
		let added = 0;
		for (const p of plans) {
			const packItem = packItems.find((x) => x.id === p.itemId)!;
			const local = p.localId ? list.find((l) => l.id === p.localId) : undefined;
			if (local) {
				local.taskIds = [...new Set([...local.taskIds, ...mapTasks(packItem.taskIds)])];
			} else if (choices.take.has(`${kind}:${p.itemId}`)) {
				list.push({ ...packItem, id: newId(), taskIds: mapTasks(packItem.taskIds) });
				added++;
			}
		}
		return added;
	};
	summary.partsAdded = addItems(plan.parts, pack.parts, file.parts, 'part');
	summary.toolsAdded = addItems(plan.tools, pack.tools, file.tools, 'tool');

	// Which blocks are taken, and their ids in the vehicle.
	const taken = plan.blocks.filter(
		(b) =>
			b.status !== 'same' && b.status !== 'unavailable' && choices.take.has(`block:${b.itemId}`)
	);
	const blockIds = new Map<string, string>();
	for (const b of plan.blocks) if (b.localId) blockIds.set(b.itemId, b.localId);
	for (const b of taken) if (!b.localId) blockIds.set(b.itemId, newId());

	const storedImages = new Map<string, string>();
	const imageFor = async (packImageId: string) => {
		let local = storedImages.get(packImageId);
		if (!local) {
			const packImage = pack.images.find((i) => i.id === packImageId)!;
			const stored = await storeImage(packImage);
			imageShas.set(stored.id, packImage.sha);
			file.images.push(stored);
			local = stored.id;
			storedImages.set(packImageId, local);
		}
		return local;
	};

	for (const b of taken) {
		const packBlock = pack.blocks.find((p) => p.id === b.itemId)!;
		const existing = b.localId ? file.blocks.find((l) => l.id === b.localId) : undefined;
		const content: Record<string, unknown> = { ...packBlock };
		const source = packBlock.source && documentMap.get(packBlock.source.documentId);
		content.source = source ? { documentId: source, page: packBlock.source!.page } : undefined;
		if (packBlock.type === 'manualPage') content.documentId = documentMap.get(packBlock.documentId);
		if (packBlock.type === 'image') content.imageId = await imageFor(packBlock.imageId);
		if (packBlock.type === 'steps') {
			const steps = [];
			for (const s of packBlock.steps) {
				const imageIds = [];
				for (const i of s.imageIds) imageIds.push(await imageFor(i));
				// A value block that isn't in the vehicle: write its value into the step.
				const text = s.text.replace(REFERENCE, (_, ref: string) => {
					const local = blockIds.get(ref);
					if (local) return `{{value:${local}}}`;
					const value = pack.blocks.find((p) => p.id === ref);
					return value?.type === 'value' ? valueSummary(value) : '';
				});
				steps.push({ text, imageIds });
			}
			content.steps = steps;
		}
		const packTaskIds = packBlock.taskIds.flatMap((t) => taskMap.get(t) ?? []);
		const sectionId = existing
			? existing.sectionId
			: packBlock.sectionId
				? placeIn(
						file.sections,
						pack.sections.find((s) => s.id === packBlock.sectionId)!,
						(s) => s
					)
				: null;
		const block = blockSchema.parse({
			...content,
			id: blockIds.get(b.itemId),
			sectionId,
			order: existing
				? existing.order
				: Math.max(
						-1,
						...file.blocks.filter((x) => x.sectionId === sectionId).map((x) => x.order)
					) + 1,
			pinned: existing?.pinned ?? false,
			taskIds: [...new Set([...(existing?.taskIds ?? []), ...packTaskIds])],
			packRef: {
				packId: pack.id,
				itemId: b.itemId,
				importedHash: `${blockHash(packBlock, ours)}:`
			},
			createdAt: existing?.createdAt ?? now,
			updatedAt: now
		});
		if (existing) {
			file.blocks[file.blocks.indexOf(existing)] = block;
			summary.updated++;
		} else {
			file.blocks.push(block);
			summary.added++;
		}
	}

	// The copies' hashes, in the pack's terms, now that every id they refer to exists.
	const written = vehicleTerms(file, pack, imageShas);
	for (const b of file.blocks)
		if (b.packRef?.packId === pack.id && b.packRef.importedHash.endsWith(':'))
			b.packRef.importedHash += blockHash(b, written);
	for (const t of file.tasks)
		if (t.packRef?.packId === pack.id && t.packRef.importedHash.endsWith(':'))
			t.packRef.importedHash += taskHash(t);
	return summary;
}

/** SHA-256 of each picture, for comparing blocks from a pack with their copies. */
export function imageSha(bytes: Uint8Array): string {
	return sha256(bytes);
}
