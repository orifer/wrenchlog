/**
 * Wrenchlog files: one vehicle with its whole history, to move it to another
 * installation or hand it to a new owner. The vehicle part is the stored
 * vehicle file, so the same conversions bring older exports up to date.
 */

import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { createHash } from 'node:crypto';
import { A_ZIP, NOT_JSON } from '../transfer-messages';
import { checkPdfHead, DocumentError } from './documents';
import { checkImageHead, ImageError } from './images';
import { AttachmentError, checkAttachmentHead } from './attachments';
import { convert } from './storage/conversions';
import { mkdir, rename } from 'node:fs/promises';
import { dirname } from 'node:path';
import { writeFileAtomic } from './storage/files';
import { attachmentPath, documentPath, imagePath } from './storage/paths';
import { createVehicle, deleteVehicle, newId } from './vehicles';

export const EXPORT_FORMAT = 'wrenchlog-vehicle';
/**
 * The wrapper's own version; the vehicle inside carries its schema version.
 * 2: the notebook's images travel in the file, as base64 in `images`.
 * 3: so do documents (PDF manuals), in `documents`; an export can leave them out.
 * 4: and the receipts and photos on service records, in `attachments`.
 */
export const EXPORT_VERSION = 4;
/**
 * Imports sent as a form (without scripts) are read whole into memory, so
 * larger ones are refused. With scripts the file is streamed instead and has
 * no limit of its own (see transfer-stream.ts).
 */
export const MAX_FORM_IMPORT_BYTES = 95 * 1024 * 1024;

/** Cloudflare's free plan refuses uploads over 100 MB, through the tunnel only. */
export const TUNNEL_UPLOAD_BYTES = 100 * 1024 * 1024;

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
	/** The receipts and photos on the vehicle's service records, by id. */
	attachments: { id: string; data: string }[];
}

/**
 * A picture or PDF from a Wrenchlog file: in memory (`bytes`) for a small file
 * read whole, or already written to a temporary file (`path`) when streamed.
 * Either way the first bytes, size and SHA-256 are known, to check it.
 */
export interface StagedFile {
	id: string;
	size: number;
	/** The first 1024 bytes. */
	head: Uint8Array;
	sha256: string;
	bytes?: Buffer;
	path?: string;
}

/** A Wrenchlog file read for import: the vehicle and the image files to store with it. */
export interface Import {
	file: VehicleFile;
	images: StagedFile[];
	documents: StagedFile[];
	attachments: StagedFile[];
}

type Files = { id: string; bytes: Uint8Array }[];
const base64 = (files: Files) =>
	files.map((f) => ({ id: f.id, data: Buffer.from(f.bytes).toString('base64') }));

export class ImportError extends Error {}

export function exportVehicle(
	file: VehicleFile,
	appVersion: string,
	images: Files = [],
	documents: Files = [],
	attachments: Files = []
): VehicleExport {
	return {
		format: EXPORT_FORMAT,
		formatVersion: EXPORT_VERSION,
		exportedAt: new Date().toISOString(),
		appVersion,
		vehicle: file,
		images: base64(images),
		documents: base64(documents),
		attachments: base64(attachments)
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
	if (text.startsWith('PK')) throw new ImportError(A_ZIP);
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		throw new ImportError(NOT_JSON);
	}
	const file = readVehicle(data);
	const record = data as Record<string, unknown>;
	return attachFiles(
		file,
		inMemory(record.images),
		inMemory(record.documents),
		inMemory(record.attachments)
	);
}

export { A_ZIP, NOT_JSON };

/** The base64 files of a Wrenchlog file read whole. */
function inMemory(raw: unknown): StagedFile[] {
	if (!Array.isArray(raw)) return [];
	const files: StagedFile[] = [];
	for (const entry of raw) {
		if (!isObject(entry) || typeof entry.id !== 'string' || typeof entry.data !== 'string')
			continue;
		const bytes = Buffer.from(entry.data, 'base64');
		files.push({
			id: entry.id,
			size: bytes.length,
			head: bytes.subarray(0, 1024),
			sha256: createHash('sha256').update(bytes).digest('hex'),
			bytes
		});
	}
	return files;
}

/**
 * The vehicle part of a Wrenchlog file (everything but the files): checked
 * against the schema, references tidied, with a fresh id.
 */
export function readVehicle(data: unknown): VehicleFile {
	if (isObject(data) && data.format === 'wrenchlog-pack') {
		throw new ImportError(
			'This is a pack, not a vehicle. Open the vehicle, then Notebook → Import a pack.'
		);
	}
	if (!isObject(data) || data.format !== EXPORT_FORMAT) {
		throw new ImportError("This isn't a Wrenchlog vehicle file.");
	}
	if (typeof data.formatVersion !== 'number') {
		throw new ImportError("This Wrenchlog file doesn't say which version of the format it uses.");
	}
	if (data.formatVersion > EXPORT_VERSION) {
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
		['receipts and photos', file.services.flatMap((s) => s.attachments)],
		['parts', file.parts],
		['tools', file.tools],
		['tyres', file.tyres],
		['tread readings', file.tyres.flatMap((t) => t.tread)],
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

	const now = new Date().toISOString();
	file.vehicle = { ...file.vehicle, id: newId(), status: 'active', updatedAt: now };
	return file;
}

/**
 * Keeps the files the vehicle lists and that are what they say. Images whose
 * file is missing or isn't a picture are dropped, with the blocks that show
 * them. Documents left out of the export are dropped too, but their manual
 * page blocks stay: they say the document is missing. Receipts and photos
 * whose file is missing are taken off their service record.
 */
export function attachFiles(
	file: VehicleFile,
	staged: StagedFile[],
	stagedDocs: StagedFile[],
	stagedAttachments: StagedFile[] = []
): Import {
	const taskIds = new Set(file.tasks.map((t) => t.id));
	const images = readImages(staged, file);
	const imageIds = new Set(images.map((i) => i.id));
	file.images = file.images.filter((i) => imageIds.has(i.id));
	const documents = readDocuments(stagedDocs, file);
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

	const attachments = readAttachments(stagedAttachments, file);
	const attachmentIds = new Set(attachments.map((a) => a.id));
	for (const record of file.services)
		record.attachments = record.attachments.filter((a) => attachmentIds.has(a.id));

	return { file, images, documents, attachments };
}

/** The receipt and photo files of a Wrenchlog file that match the service records' lists. */
function readAttachments(staged: StagedFile[], file: VehicleFile): StagedFile[] {
	const listed = new Map(
		file.services.flatMap((s) => s.attachments).map((a) => [a.id, a] as const)
	);
	const attachments: StagedFile[] = [];
	for (const entry of staged) {
		const meta = listed.get(entry.id);
		if (!meta || attachments.some((a) => a.id === entry.id)) continue;
		try {
			meta.mediaType = checkAttachmentHead(entry.head, entry.size);
		} catch (error) {
			if (error instanceof AttachmentError) continue;
			throw error;
		}
		meta.bytes = entry.size;
		attachments.push(entry);
	}
	return attachments;
}

/** The PDF files of a Wrenchlog file that match the vehicle's list of documents. */
function readDocuments(staged: StagedFile[], file: VehicleFile): StagedFile[] {
	const listed = new Map(file.documents.map((d) => [d.id, d]));
	const documents: StagedFile[] = [];
	for (const entry of staged) {
		const meta = listed.get(entry.id);
		if (!meta || documents.some((d) => d.id === entry.id)) continue;
		try {
			checkPdfHead(entry.head, entry.size);
		} catch (error) {
			if (error instanceof DocumentError) continue;
			throw error;
		}
		meta.fingerprint = entry.sha256;
		documents.push(entry);
	}
	return documents;
}

/** The image files of a Wrenchlog file that match the vehicle's list of images. */
function readImages(staged: StagedFile[], file: VehicleFile): StagedFile[] {
	const listed = new Map(file.images.map((i) => [i.id, i]));
	const images: StagedFile[] = [];
	for (const entry of staged) {
		const meta = listed.get(entry.id);
		if (!meta || images.some((i) => i.id === entry.id)) continue;
		try {
			meta.mediaType = checkImageHead(entry.head, entry.size);
		} catch (error) {
			if (error instanceof ImageError) continue;
			throw error;
		}
		meta.bytes = entry.size;
		images.push(entry);
	}
	return images;
}

/** Moves a file read for import to where the vehicle keeps it. */
async function place(file: StagedFile, target: string): Promise<void> {
	if (file.path) {
		await mkdir(dirname(target), { recursive: true });
		await rename(file.path, target);
	} else if (file.bytes) {
		await writeFileAtomic(target, file.bytes);
	}
}

/**
 * Stores an imported vehicle with its pictures, manuals and receipts, all or nothing: a
 * vehicle without them would look complete but isn't. Returns its slug.
 */
export async function storeImport(imported: Import): Promise<string> {
	const slug = await createVehicle(imported.file);
	try {
		for (const image of imported.images) await place(image, imagePath(slug, image.id));
		for (const document of imported.documents)
			await place(document, documentPath(slug, document.id));
		for (const attachment of imported.attachments)
			await place(attachment, attachmentPath(slug, attachment.id));
	} catch (error) {
		await deleteVehicle(slug);
		throw error;
	}
	return slug;
}
