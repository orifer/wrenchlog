/**
 * A Content-Disposition header that keeps the file's real name: plain ASCII
 * for old browsers, and the exact name (spaces, accents) for the rest, instead
 * of showing "%20" in place of spaces.
 */
export function contentDisposition(kind: 'attachment' | 'inline', name: string): string {
	const ascii = name
		.normalize('NFKD')
		.replace(/[^\x20-\x7e]/g, '')
		.replace(/["\\]/g, '')
		.trim();
	const encoded = encodeURIComponent(name).replace(
		/['()*]/g,
		(c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
	);
	return `${kind}; filename="${ascii || 'download'}"; filename*=UTF-8''${encoded}`;
}
