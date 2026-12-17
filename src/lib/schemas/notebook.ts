import { z } from 'zod';

/**
 * The notebook: sections and blocks of a few types, plus the documents (PDF
 * manuals) and images they refer to. See docs/notebook.md.
 */

const id = z
	.string()
	.min(1)
	.max(64)
	.regex(/^[A-Za-z0-9_-]+$/, 'Invalid id');
const text = (max: number) => z.string().trim().max(max);
const timestamp = z.iso.datetime();
const page = z.number().int().min(1).max(100_000);

/** Where an item came from when it was imported from a pack, so a newer pack updates it. */
export const packRefSchema = z.object({
	packId: id,
	itemId: id,
	/** Hash of the item as imported: a different hash now means it was edited since. */
	importedHash: z.string().max(128)
});

export const notebookSectionSchema = z.object({
	id,
	name: text(80).min(1),
	order: z.number().int(),
	packRef: packRefSchema.optional()
});

export const BLOCK_TYPES = [
	'value',
	'table',
	'steps',
	'note',
	'checklist',
	'link',
	'manualPage',
	'image'
] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const MAX_TAGS = 20;
export const MAX_BLOCK_TITLE = 160;

const blockBase = {
	id,
	/** null: not in a section ("Unsorted"). */
	sectionId: id.nullable(),
	order: z.number().int(),
	title: text(MAX_BLOCK_TITLE).default(''),
	tags: z.array(text(40).min(1)).max(MAX_TAGS).default([]),
	pinned: z.boolean().default(false),
	/** Maintenance tasks this block belongs to. The only place the link is stored. */
	taskIds: z.array(id).max(500).default([]),
	/** The manual page it was taken from. */
	source: z.object({ documentId: id, page }).optional(),
	packRef: packRefSchema.optional(),
	createdAt: timestamp,
	updatedAt: timestamp
};

export const valueEntrySchema = z.object({
	/** e.g. ["winter", "solo"]. Empty for a single, unconditional value. */
	conditions: z.array(text(60).min(1)).max(10).default([]),
	value: text(60).min(1)
});

export const stepSchema = z.object({
	/**
	 * May refer to value blocks as {{value:<blockId>}}; they're shown with the
	 * block's current value.
	 */
	text: text(2000).min(1),
	imageIds: z.array(id).max(20).default([])
});

export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

export const blockSchema = z.discriminatedUnion('type', [
	z.object({
		...blockBase,
		type: z.literal('value'),
		unit: text(20).default(''),
		values: z.array(valueEntrySchema).min(1).max(50)
	}),
	z.object({
		...blockBase,
		type: z.literal('table'),
		columns: z.array(text(80)).min(1).max(20),
		rows: z.array(z.array(text(200)).max(20)).max(300)
	}),
	z.object({
		...blockBase,
		type: z.literal('steps'),
		steps: z.array(stepSchema).min(1).max(100),
		toolIds: z.array(id).max(100).default([]),
		partIds: z.array(id).max(100).default([]),
		difficulty: z.enum(DIFFICULTIES).optional(),
		timeMinutes: z.number().int().min(1).max(100_000).optional()
	}),
	z.object({ ...blockBase, type: z.literal('note'), text: text(10_000).min(1) }),
	z.object({
		...blockBase,
		type: z.literal('checklist'),
		items: z
			.array(z.object({ text: text(300).min(1), done: z.boolean().default(false) }))
			.min(1)
			.max(200)
	}),
	z.object({
		...blockBase,
		type: z.literal('link'),
		url: z
			.string()
			.trim()
			.max(2000)
			.refine((v) => /^https?:\/\/[^\s]+$/i.test(v), 'Use a web address starting with https://'),
		note: text(500).default('')
	}),
	z.object({ ...blockBase, type: z.literal('manualPage'), documentId: id, page }),
	z.object({ ...blockBase, type: z.literal('image'), imageId: id, caption: text(500).default('') })
]);

/** A range of PDF pages and the printed numbers they carry, e.g. pages 9–44 are 1.1, 1.2… */
export const pageLabelSchema = z.object({
	fromPage: page,
	toPage: page,
	prefix: text(20).default(''),
	start: z.number().int().min(0).max(100_000).default(1)
});

export const documentSchema = z.object({
	id,
	title: text(160).min(1),
	/** Stored as documents/<id>.pdf; this is the name it was uploaded with. */
	fileName: text(255),
	pageCount: z.number().int().min(1).max(100_000),
	pageLabels: z.array(pageLabelSchema).max(500).default([]),
	/** SHA-256 of the PDF, hex. */
	fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
	createdAt: timestamp
});

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const imageSchema = z.object({
	id,
	/** Stored as assets/<id> with this type. */
	mediaType: z.enum(IMAGE_TYPES),
	bytes: z.number().int().min(1),
	createdAt: timestamp
});

export type PackRef = z.infer<typeof packRefSchema>;
export type NotebookSection = z.infer<typeof notebookSectionSchema>;
export type Block = z.infer<typeof blockSchema>;
export type BlockOf<T extends BlockType> = Extract<Block, { type: T }>;
export type ValueEntry = z.infer<typeof valueEntrySchema>;
export type VehicleDocument = z.infer<typeof documentSchema>;
export type StoredImage = z.infer<typeof imageSchema>;
