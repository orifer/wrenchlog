/**
 * Wrenchlog files: one vehicle with its whole history, to move it to another
 * installation or hand it to a new owner. The vehicle part is the stored
 * vehicle file, so the same conversions bring older exports up to date.
 */

import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { checkPdf, DocumentError, fingerprint } from './documents';
import { checkImage, ImageError } from './images';
import { convert } from './storage/conversions';
import { newId } from './vehicles';

export const EXPORT_FORMAT = 'wrenchlog-vehicle';
/**
 * The wrapper's own version; the vehicle inside carries its schema version.
 * 2: the notebook's images travel in the file, as base64 in `images`.
 * 3: so do documents (PDF manuals), in `documents`; an export can leave them out.
 */
export const EXPORT_VERSION = 3;
/** Imports larger than this are refused before reading. Cloudflare's free plan stops uploads at 100 MB. */
export const MAX_IMPORT_BYTES = 95 * 1024 * 1024;

export interface VehicleExport {
	format: typeof EXPORT_FORMAT;
	formatVersion: number;
	exportedAt: string;
	appVersion: string;
	vehicle: VehicleFile;
	/** The image files described in vehicle.images, by id. */
	images: { id: string; data: string }[];
	/** The PDF files described in vehicle.documents, by id; documents without one aren't imported. */
	documents: { id: string; data: string }[];
}

/** A Wrenchlog file read for import: the vehicle and the image files to store with it. */
export interface Import {
	file: VehicleFile;
	images: { id: string; bytes: Buffer }[];
	documents: { id: string; bytes: Buffer }[];
}

type Files = { id: string; bytes: Uint8Array }[];
const base64 = (files: Files) =>
	files.map((f) => ({ id: f.id, data: Buffer.from(f.bytes).toString('base64') }));

export class ImportError extends Error {}

export function exportVehicle(
	file: VehicleFile,
	appVersion: string,
	images: Files = [],
	documents: Files = []
): VehicleExport {
	return {
		format: EXPORT_FORMAT,
		formatVersion: EXPORT_VERSION,
		exportedAt: new Date().toISOString(),
		appVersion,
		vehicle: file,
		images: base64(images),
		documents: base64(documents)
	};
}

function isObject(value: unknown): value is Record<string, unknown> {
	return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Reads a Wrenchlog file into a vehicle ready to store as a new one: checked
 * against the schema, references tidied, with a fresh id. Throws ImportError
 * with a message for the person importing.
 */
export function readImport(text: string): Import {
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		throw new ImportError("This isn't a Wrenchlog file: it can't be read as JSON.");
	}
	if (isObject(data) && data.format === 'wrenchlog-pack') {
		throw new ImportError(
			'This is a pack, not a vehicle. Open the vehicle, then Notebook → Import a pack.'
		);
	}
	if (!isObject(data) || data.format !== EXPORT_FORMAT) {
		throw new ImportError("This isn't a Wrenchlog vehicle file.");
	}
	if (typeof data.formatVersion !== 'number' || data.formatVersion > EXPORT_VERSION) {
		throw new ImportError(
			'This file was made by a newer version of Wrenchlog. Update this installation, then import it again.'
		);
	}
	if (!isObject(data.vehicle)) throw new ImportError('The file has no vehicle in it.');

	let converted: Record<string, unknown>;
	try {
		converted = convert('vehicle', data.vehicle, VEHICLE_SCHEMA_VERSION).data;
	} catch (error) {
		const newer = (error as Error).message.includes('newer version');
		throw new ImportError(
			newer
				? 'This file was made by a newer version of Wrenchlog. Update this installation, then import it again.'
				: `The vehicle in the file can't be read: ${(error as Error).message}.`
		);
	}

	const parsed = vehicleFileSchema.safeParse(converted);
	if (!parsed.success) {
		const issue = parsed.error.issues[0];
		const where = issue.path.join('.');
		throw new ImportError(
			`The file doesn't match the Wrenchlog format${where ? ` at ${where}` : ''}: ${issue.message}.`
		);
	}
	const file = parsed.data;

	for (const [name, list] of [
		['groups', file.groups],
		['tasks', file.tasks],
		['service records', file.services],
		['parts', file.parts],
		['tools', file.tools],
		['tyres', file.tyres],
		['batteries', file.batteries],
		['battery readings', file.batteries.flatMap((b) => b.readings)],
		['odometer readings', file.odometer],
		['notebook sections', file.sections],
		['notebook blocks', file.blocks]
	] as const) {
		const ids = new Set(list.map((item) => item.id));
		if (ids.size !== list.length) {
			throw new ImportError(`The file has ${name} that share an id, so it can't be imported.`);
		}
	}

	// Tidy references the file may get wrong: they'd hide tasks or count nothing.
	const groupIds = new Set(file.groups.map((g) => g.id));
	const taskIds = new Set(file.tasks.map((t) => t.id));
	for (const task of file.tasks) {
		if (task.groupId !== null && !groupIds.has(task.groupId)) task.groupId = null;
	}
	for (const record of file.services) {
		record.taskIds = record.taskIds.filter((id) => taskIds.has(id));
	}
	for (const item of [...file.parts, ...file.tools]) {
		item.taskIds = item.taskIds.filter((id) => taskIds.has(id));
	}

	// Images whose file is missing or isn't a picture are dropped, with the blocks
	// that show them. Documents left out of the export are dropped too, but their
	// manual page blocks stay: they say the document is missing.
	const images = readImages(data.images, file);
	const imageIds = new Set(images.map((i) => i.id));
	file.images = file.images.filter((i) => imageIds.has(i.id));
	const documents = readDocuments(data.documents, file);
	const documentIds = new Set(documents.map((d) => d.id));
	file.documents = file.documents.filter((d) => documentIds.has(d.id));
	file.blocks = file.blocks.filter((b) => b.type !== 'image' || imageIds.has(b.imageId));
	const sectionIds = new Set(file.sections.map((s) => s.id));
	for (const block of file.blocks) {
		if (block.sectionId !== null && !sectionIds.has(block.sectionId)) block.sectionId = null;
		block.taskIds = block.taskIds.filter((id) => taskIds.has(id));
		if (block.source && !documentIds.has(block.source.documentId)) delete block.source;
		if (block.type === 'steps')
			for (const step of block.steps)
				step.imageIds = step.imageIds.filter((id) => imageIds.has(id));
	}

	const now = new Date().toISOString();
	file.vehicle = { ...file.vehicle, id: newId(), status: 'active', updatedAt: now };
	return { file, images, documents };
}

/** The PDF files of a Wrenchlog file that match the vehicle's list of documents. */
function readDocuments(raw: unknown, file: VehicleFile): Import['documents'] {
	if (!Array.isArray(raw)) return [];
	const listed = new Map(file.documents.map((d) => [d.id, d]));
	const documents: Import['documents'] = [];
	for (const entry of raw) {
		if (!isObject(entry) || typeof entry.id !== 'string' || typeof entry.data !== 'string')
			continue;
		const meta = listed.get(entry.id);
		if (!meta || documents.some((d) => d.id === entry.id)) continue;
		const bytes = Buffer.from(entry.data, 'base64');
		try {
			checkPdf(bytes);
		} catch (error) {
			if (error instanceof DocumentError) continue;
			throw error;
		}
		meta.fingerprint = fingerprint(bytes);
		documents.push({ id: entry.id, bytes });
	}
	return documents;
}

/** The image files of a Wrenchlog file that match the vehicle's list of images. */
function readImages(raw: unknown, file: VehicleFile): Import['images'] {
	if (!Array.isArray(raw)) return [];
	const listed = new Map(file.images.map((i) => [i.id, i]));
	const images: Import['images'] = [];
	for (const entry of raw) {
		if (!isObject(entry) || typeof entry.id !== 'string' || typeof entry.data !== 'string')
			continue;
		const meta = listed.get(entry.id);
		if (!meta || images.some((i) => i.id === entry.id)) continue;
		const bytes = Buffer.from(entry.data, 'base64');
		try {
			meta.mediaType = checkImage(bytes);
		} catch (error) {
			if (error instanceof ImageError) continue;
			throw error;
		}
		meta.bytes = bytes.length;
		images.push({ id: entry.id, bytes });
	}
	return images;
}
