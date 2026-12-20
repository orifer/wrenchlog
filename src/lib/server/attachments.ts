/**
 * Receipts, invoices and photos on service records: stored as
 * attachments/<id> in the vehicle's folder, described on the record. They're
 * kept apart from the notebook's pictures, which a pack import tidies away
 * when no block shows them, and from manuals.
 */

import { readFile, rm } from 'node:fs/promises';
import type { Attachment, ServiceRecord, VehicleFile } from '../schemas/vehicle';
import { MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS } from '../limits';
import { imageType } from './images';
import { writeFileAtomic } from './storage/files';
import { attachmentPath } from './storage/paths';
import { newId } from './vehicles';

export { MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS };

export class AttachmentError extends Error {}

/** Files can't be sent back to the form, so a refused save asks for them again. */
export const CHOOSE_AGAIN = 'Choose the files again: they are kept only once the service is saved';

/** The type from the file's first bytes; the name and the browser's claim aren't trusted. */
export function attachmentType(head: Uint8Array): Attachment['mediaType'] | undefined {
	const image = imageType(head);
	if (image) return image;
	// "%PDF-" near the start; some files have a few bytes before it.
	if (Buffer.from(head.subarray(0, 1024)).toString('latin1').includes('%PDF-'))
		return 'application/pdf';
	return undefined;
}

/** Checks a file's first bytes and size. Throws AttachmentError with a message for the person uploading. */
export function checkAttachmentHead(
	head: Uint8Array,
	size: number,
	name = 'That file'
): Attachment['mediaType'] {
	if (size === 0) throw new AttachmentError(`${name} is empty`);
	if (size > MAX_ATTACHMENT_BYTES)
		throw new AttachmentError(`${name} is too large (15 MB at most)`);
	const type = attachmentType(head);
	if (!type)
		throw new AttachmentError(`${name} isn't a photo or a PDF: use JPEG, PNG, WebP or PDF`);
	return type;
}

/** A name to show and download a file under: no folders, no control characters. */
export function attachmentName(name: string, mediaType: Attachment['mediaType']): string {
	const clean = name
		.replace(/^.*[\\/]/, '')
		.split('')
		.filter((c) => c >= ' ' && c !== '\u007f')
		.join('')
		.trim()
		.slice(0, 255)
		.trim();
	if (clean) return clean;
	return mediaType === 'application/pdf' ? 'receipt.pdf' : 'photo';
}

/** A file from the job card, checked and ready to store. */
export interface Upload {
	name: string;
	mediaType: Attachment['mediaType'];
	bytes: Uint8Array;
}

/**
 * The files chosen in the job card's "attachment" field, checked. Returns the
 * first problem as a message instead, for the field.
 */
export async function readUploads(form: FormData): Promise<{ uploads: Upload[]; error?: string }> {
	const files = form
		.getAll('attachment')
		.filter((v): v is File => typeof v !== 'string' && v.size > 0);
	if (files.length > MAX_ATTACHMENTS)
		return { uploads: [], error: `Choose ${MAX_ATTACHMENTS} files at most` };
	const uploads: Upload[] = [];
	for (const file of files) {
		const shown = file.name ? `“${attachmentName(file.name, 'application/pdf')}”` : 'A file';
		if (file.size > MAX_ATTACHMENT_BYTES)
			return { uploads: [], error: `${shown} is too large (15 MB at most)` };
		const bytes = new Uint8Array(await file.arrayBuffer());
		try {
			const mediaType = checkAttachmentHead(bytes.subarray(0, 1024), bytes.length, shown);
			uploads.push({ name: attachmentName(file.name, mediaType), mediaType, bytes });
		} catch (error) {
			if (error instanceof AttachmentError) return { uploads: [], error: error.message };
			throw error;
		}
	}
	return { uploads };
}

/**
 * Writes the files and returns their descriptions, to put on the record. If
 * one fails, the ones already written are removed.
 */
export async function storeUploads(slug: string, uploads: Upload[]): Promise<Attachment[]> {
	const stored: Attachment[] = [];
	try {
		for (const upload of uploads) {
			const attachment: Attachment = {
				id: newId(),
				name: upload.name,
				mediaType: upload.mediaType,
				bytes: upload.bytes.length,
				createdAt: new Date().toISOString()
			};
			await writeFileAtomic(attachmentPath(slug, attachment.id), upload.bytes);
			stored.push(attachment);
		}
	} catch (error) {
		await deleteAttachmentFiles(
			slug,
			stored.map((a) => a.id)
		);
		throw error;
	}
	return stored;
}

export async function readAttachment(slug: string, id: string): Promise<Buffer | undefined> {
	try {
		return await readFile(attachmentPath(slug, id));
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw error;
	}
}

export async function deleteAttachmentFiles(slug: string, ids: string[]): Promise<void> {
	await Promise.all(ids.map((id) => rm(attachmentPath(slug, id), { force: true })));
}

/** Every attachment of the vehicle, with the record it's on. */
export function allAttachments(
	file: VehicleFile
): { attachment: Attachment; record: ServiceRecord }[] {
	return file.services.flatMap((record) =>
		record.attachments.map((attachment) => ({ attachment, record }))
	);
}

/** An attachment of any of the vehicle's service records. */
export function findAttachment(file: VehicleFile, id: string): Attachment | undefined {
	for (const record of file.services) {
		const found = record.attachments.find((a) => a.id === id);
		if (found) return found;
	}
	return undefined;
}
