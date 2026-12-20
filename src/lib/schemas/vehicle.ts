import { z } from 'zod';
import { MAX_ATTACHMENTS } from '../limits';
import { isIsoDate } from '../domain/dates';
import {
	blockSchema,
	documentSchema,
	imageSchema,
	notebookSectionSchema,
	packRefSchema
} from './notebook';

/** The current format of a vehicle file. Bump it with a conversion in server/storage/conversions.ts. */
export const VEHICLE_SCHEMA_VERSION = 9;

export const isoDate = z.string().refine(isIsoDate, 'Use a date like 2027-03-14');
export const id = z
	.string()
	.min(1)
	.max(64)
	.regex(/^[A-Za-z0-9_-]+$/, 'Invalid id');
const text = (max: number) => z.string().trim().max(max);
const km = z.number().int().min(0).max(10_000_000);
const timestamp = z.iso.datetime();

export const VEHICLE_TYPES = ['motorcycle', 'car', 'other'] as const;

/** The colours a vehicle can be told apart by in the garage (U23), muted on purpose. */
export const VEHICLE_COLOURS = ['teal', 'ochre', 'olive', 'plum', 'sand', 'graphite'] as const;
export type VehicleColour = (typeof VEHICLE_COLOURS)[number];

export const odometerReadingSchema = z.object({
	id,
	date: isoDate,
	km,
	source: z.enum(['manual', 'import']).default('manual'),
	note: text(500).optional()
});

export const taskGroupSchema = z.object({
	id,
	name: text(80).min(1),
	order: z.number().int(),
	packRef: packRefSchema.optional()
});

/**
 * When the task was last done before any service record in Wrenchlog: the
 * starting point of its schedule. Either part may be unknown.
 */
export const lastDoneSchema = z.object({
	date: isoDate.optional(),
	km: km.optional()
});

export const taskSchema = z.object({
	id,
	groupId: id.nullable(),
	name: text(120).min(1),
	intervalKm: z.number().int().min(1).max(1_000_000).optional(),
	intervalMonths: z.number().int().min(1).max(600).optional(),
	baseline: lastDoneSchema.default({}),
	notes: text(5000).default(''),
	active: z.boolean().default(true),
	order: z.number().int(),
	packRef: packRefSchema.optional()
});

export const ATTACHMENT_TYPES = [
	'image/jpeg',
	'image/png',
	'image/webp',
	'application/pdf'
] as const;

/** A receipt, invoice or photo kept with a service record, stored as attachments/<id>. */
export const attachmentSchema = z.object({
	id,
	/** The name it was uploaded with, to show and download it under. */
	name: text(255).min(1),
	mediaType: z.enum(ATTACHMENT_TYPES),
	bytes: z.number().int().min(1),
	createdAt: timestamp
});

export const serviceRecordSchema = z.object({
	id,
	date: isoDate,
	dateEstimated: z.boolean().default(false),
	km: km.optional(),
	taskIds: z.array(id).max(500).default([]),
	title: text(160).default(''),
	notes: text(5000).default(''),
	cost: z.number().min(0).max(10_000_000).optional(),
	vendor: text(120).optional(),
	diy: z.boolean().optional(),
	attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).default([])
});

export const COST_RECURRENCES = ['once', 'monthly', 'yearly'] as const;

/**
 * Money spent on the vehicle outside the service log: insurance, tax, gear…
 * A recurring cost counts on its date and every month or year after it, up to
 * its end date. A new price is a new cost, so past years keep their amounts.
 */
export const costSchema = z.object({
	id,
	/** Empty: shown by its category. */
	title: text(120).default(''),
	category: text(40).min(1),
	amount: z.number().min(0).max(10_000_000),
	date: isoDate,
	recurrence: z.enum(COST_RECURRENCES).default('once'),
	/** The last day a recurring cost counts on. */
	endDate: isoDate.optional(),
	vendor: text(120).optional(),
	notes: text(5000).default(''),
	/** A notification this many days before each time it comes up. */
	remindDays: z.number().int().min(1).max(60).optional()
});

/** How long before a cost its reminder can come. */
export const REMIND_DAYS = [1, 3, 7, 14, 30] as const;

/** Shop links: up to 10 web addresses. */
const links = z
	.array(
		z
			.string()
			.trim()
			.max(2000)
			.refine((v) => /^https?:\/\/[^\s]+$/i.test(v), 'Use a web address starting with https://')
	)
	.max(10)
	.default([]);

/**
 * A part a job needs: oil, a filter, pads. Part numbers are alternatives that
 * fit. One part can serve several tasks; each task lists its parts.
 */
export const partSchema = z.object({
	id,
	name: text(120).min(1),
	partNumbers: z.array(text(60).min(1)).max(20).default([]),
	/** Free text: "1", "4 L", "2 sets". */
	quantity: text(40).optional(),
	/** The price for that quantity. */
	price: z.number().min(0).max(10_000_000).optional(),
	links,
	notes: text(5000).default(''),
	taskIds: z.array(id).max(500).default([])
});

/** A tool you have, or would like to buy (on the wishlist). */
export const toolSchema = z.object({
	id,
	name: text(120).min(1),
	/** false: on the wishlist. */
	owned: z.boolean().default(true),
	price: z.number().min(0).max(10_000_000).optional(),
	links,
	notes: text(5000).default(''),
	taskIds: z.array(id).max(500).default([])
});

/** A tyre's DOT date code: week and year it was made, "2423" = week 24 of 2023. */
export const dotCode = z
	.string()
	.regex(
		/^(0[1-9]|[1-4]\d|5[0-3])\d{2}$/,
		'Use the four digits after DOT: week then year, e.g. 2423'
	);

/**
 * A tyre, on the vehicle or taken off. Removed tyres stay as history.
 * Distances in km.
 */
/** As many tread readings as a tyre's record keeps. */
export const MAX_TREAD_READINGS = 1000;

/** A tread depth measured in the main groove. */
export const treadReadingSchema = z.object({
	id,
	date: isoDate,
	mm: z.number().min(0).max(30),
	note: text(200).optional()
});

export const tyreSchema = z.object({
	id,
	/** "Front", "Rear", or your own: "Front left", "Spare". */
	position: text(40).min(1),
	brand: text(60).optional(),
	model: text(80).optional(),
	size: text(40).optional(),
	dot: dotCode.optional(),
	fittedDate: isoDate.optional(),
	fittedKm: km.optional(),
	removedDate: isoDate.optional(),
	removedKm: km.optional(),
	/** Wear, pressures you like, punctures… */
	notes: text(5000).default(''),
	/** Tread depths measured over its life. */
	tread: z.array(treadReadingSchema).max(MAX_TREAD_READINGS).default([])
});

/** As many readings as a battery's record keeps. */
export const MAX_BATTERY_READINGS = 1000;

export const batteryReadingSchema = z.object({
	id,
	date: isoDate,
	/** Resting voltage. */
	volts: z.number().min(0).max(30),
	note: text(200).optional()
});

/** What a battery is: it sets the voltages that count as low and flat. */
export const BATTERY_KINDS = ['lead-12', 'lithium-12', 'lead-6'] as const;
export type BatteryKind = (typeof BATTERY_KINDS)[number];
export const BATTERY_KIND_LABELS: Record<BatteryKind, string> = {
	'lead-12': '12 V lead-acid',
	'lithium-12': '12 V lithium',
	'lead-6': '6 V lead-acid'
};

/** A battery, in the vehicle or taken out, with its measured voltages. */
export const batterySchema = z.object({
	id,
	/** Batteries from before the type was asked are 12 V lead-acid. */
	kind: z.enum(BATTERY_KINDS).default('lead-12'),
	model: text(120).optional(),
	fittedDate: isoDate.optional(),
	removedDate: isoDate.optional(),
	readings: z.array(batteryReadingSchema).max(MAX_BATTERY_READINGS).default([]),
	notes: text(5000).default('')
});

export const vehicleEventSchema = z.object({
	id,
	date: isoDate.optional(),
	text: text(500).min(1)
});

export const vehicleSchema = z.object({
	id,
	type: z.enum(VEHICLE_TYPES),
	name: text(80).min(1),
	/** Its colour on the garage tile and beside its name; none is the neutral tile. */
	colour: z.enum(VEHICLE_COLOURS).optional(),
	make: text(80).optional(),
	model: text(80).optional(),
	year: z.number().int().min(1885).max(2200).optional(),
	manufactureDate: isoDate.optional(),
	ownedSince: isoDate.optional(),
	licensePlate: text(32).optional(),
	vin: text(32).optional(),
	rangeKm: z.number().int().min(0).max(100_000).optional(),
	expectedKmPerYear: z.number().int().min(0).max(1_000_000).optional(),
	/** Off the road until this day (a winter, a rebuild): no distance expected before it. */
	laidUpUntil: isoDate.optional(),
	notes: text(10_000).default(''),
	maintenanceBudget: z.number().min(0).max(10_000_000).optional(),
	workshopPrice: z.number().min(0).max(10_000_000).optional(),
	history: z.array(vehicleEventSchema).default([]),
	status: z.enum(['active', 'archived']).default('active'),
	createdAt: timestamp,
	updatedAt: timestamp
});

export const vehicleFileSchema = z.object({
	schemaVersion: z.literal(VEHICLE_SCHEMA_VERSION),
	vehicle: vehicleSchema,
	odometer: z.array(odometerReadingSchema).default([]),
	groups: z.array(taskGroupSchema).default([]),
	tasks: z.array(taskSchema).default([]),
	services: z.array(serviceRecordSchema).default([]),
	costs: z.array(costSchema).default([]),
	parts: z.array(partSchema).default([]),
	tools: z.array(toolSchema).default([]),
	tyres: z.array(tyreSchema).default([]),
	batteries: z.array(batterySchema).default([]),
	sections: z.array(notebookSectionSchema).default([]),
	blocks: z.array(blockSchema).default([]),
	documents: z.array(documentSchema).default([]),
	images: z.array(imageSchema).default([])
});

export type OdometerReading = z.infer<typeof odometerReadingSchema>;
export type TaskGroup = z.infer<typeof taskGroupSchema>;
export type LastDone = z.infer<typeof lastDoneSchema>;
export type Task = z.infer<typeof taskSchema>;
export type ServiceRecord = z.infer<typeof serviceRecordSchema>;
export type Attachment = z.infer<typeof attachmentSchema>;
export type Cost = z.infer<typeof costSchema>;
export type CostRecurrence = Cost['recurrence'];
export type Part = z.infer<typeof partSchema>;
export type Tool = z.infer<typeof toolSchema>;
export type Tyre = z.infer<typeof tyreSchema>;
export type Battery = z.infer<typeof batterySchema>;
export type BatteryReading = z.infer<typeof batteryReadingSchema>;
export type TreadReading = z.infer<typeof treadReadingSchema>;
export type Vehicle = z.infer<typeof vehicleSchema>;
export type VehicleType = Vehicle['type'];
export type VehicleFile = z.infer<typeof vehicleFileSchema>;
