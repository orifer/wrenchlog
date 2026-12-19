/**
 * Documents (PDF manuals): stored as documents/<id>.pdf in the vehicle's
 * folder, described in the vehicle file's `documents` list.
 */

import { createHash } from 'node:crypto';
import { rm, stat } from 'node:fs/promises';
import type { VehicleDocument } from '../schemas/notebook';
import type { VehicleFile } from '../schemas/vehicle';
import { writeFileAtomic } from './storage/files';
import { documentPath } from './storage/paths';
import { newId } from './vehicles';

import { MAX_DOCUMENT_BYTES } from '../limits';

export { MAX_DOCUMENT_BYTES };

export class DocumentError extends Error {}

/** Checks a PDF's bytes. Throws DocumentError with a message for the person uploading. */
export function checkPdf(bytes: Uint8Array): void {
	checkPdfHead(bytes.subarray(0, 1024), bytes.length);
}

/** The same check from a file's first 1024 bytes and its size. */
export function checkPdfHead(head: Uint8Array, size: number): void {
	if (size === 0) throw new DocumentError('Choose a PDF file');
	if (size > MAX_DOCUMENT_BYTES) throw new DocumentError('That PDF is too large (95 MB at most)');
	// "%PDF-" near the start; some files have a few bytes before it.
	if (!Buffer.from(head.subarray(0, 1024)).toString('latin1').includes('%PDF-'))
		throw new DocumentError("That file isn't a PDF");
}

export function fingerprint(bytes: Uint8Array): string {
	return createHash('sha256').update(bytes).digest('hex');
}

/** Stores a PDF and returns its description, to add to the vehicle file. */
export async function saveDocument(
	slug: string,
	bytes: Uint8Array,
	details: Pick<VehicleDocument, 'title' | 'fileName' | 'pageCount' | 'pageLabels'>
): Promise<VehicleDocument> {
	checkPdf(bytes);
	const document: VehicleDocument = {
		id: newId(),
		...details,
		fingerprint: fingerprint(bytes),
		createdAt: new Date().toISOString()
	};
	await writeFileAtomic(documentPath(slug, document.id), bytes);
	return document;
}

export async function documentSize(slug: string, id: string): Promise<number | undefined> {
	try {
		return (await stat(documentPath(slug, id))).size;
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw error;
	}
}

export async function deleteDocumentFile(slug: string, id: string): Promise<void> {
	await rm(documentPath(slug, id), { force: true });
}

/**
 * Removes a document from the vehicle file. Manual page blocks that open it
 * stay (they show that the document is missing, and can be pointed at another
 * one); other blocks lose it as their source.
 */
export function forgetDocument(file: VehicleFile, id: string): void {
	file.documents = file.documents.filter((d) => d.id !== id);
	for (const block of file.blocks) if (block.source?.documentId === id) delete block.source;
}
