/** Size limits shared by the server and the browser, so a file too large is caught before it's sent. */

/** Cloudflare's free plan stops uploads at 100 MB; this leaves room for the form around it. */
export const MAX_DOCUMENT_BYTES = 95 * 1024 * 1024;

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

/** A receipt, invoice or photo on a service record. Photos are made smaller on the phone first. */
export const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;
/** Receipts and photos on one service record. */
export const MAX_ATTACHMENTS = 20;

/**
 * The most a form may send. Forms are read whole into memory, so this keeps
 * them to the largest file plus the form around it. Only the vehicle import
 * is streamed to disk and goes beyond it.
 */
export const FORM_BODY_LIMIT = 100 * 1024 * 1024;

/** "95 MB", "15 MB", "300 KB". */
export function formatBytes(bytes: number): string {
	if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
	return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Reads a size like adapter-node's BODY_SIZE_LIMIT: "512K", "100M", "1G", "Infinity" or bytes. */
export function parseBytes(value: string | undefined, fallback: number): number {
	if (!value) return fallback;
	if (value.trim() === 'Infinity') return Infinity;
	const match = /^\s*(\d+(?:\.\d+)?)\s*([kmg]?)b?\s*$/i.exec(value);
	if (!match) return fallback;
	const scale = { '': 1, k: 1024, m: 1024 ** 2, g: 1024 ** 3 }[match[2].toLowerCase() as '' | 'k'];
	return Math.floor(Number(match[1]) * scale);
}
