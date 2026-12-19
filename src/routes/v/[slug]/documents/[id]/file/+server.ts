import { contentDisposition } from '#lib/server/download.js';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { error } from '@sveltejs/kit';
import { documentPath } from '#lib/server/storage/paths.js';
import { requireVehicle } from '#lib/server/vehicle-page.js';
import type { RequestHandler } from './$types';

/**
 * The PDF itself, with byte ranges so the viewer downloads only the pages it
 * shows. Needs a login, like every page. A document's content never changes,
 * so browsers may keep it.
 */
export const GET: RequestHandler = async ({ params, request }) => {
	const file = await requireVehicle(params.slug);
	const document = file.documents.find((d) => d.id === params.id);
	if (!document) error(404, 'Document not found');
	const path = documentPath(params.slug, document.id);
	let size: number;
	try {
		size = (await stat(path)).size;
	} catch {
		error(404, 'Document not found');
	}

	const headers: Record<string, string> = {
		'content-type': 'application/pdf',
		'accept-ranges': 'bytes',
		'cache-control': 'private, max-age=31536000, immutable',
		'content-disposition': contentDisposition('inline', document.fileName || 'document.pdf'),
		'x-content-type-options': 'nosniff'
	};

	let start = 0;
	let end = size - 1;
	let status = 200;
	const range = request.headers.get('range');
	if (range) {
		const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
		if (m && (m[1] || m[2])) {
			if (m[1]) {
				start = Number(m[1]);
				end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
			} else {
				// "bytes=-500": the last 500 bytes.
				start = Math.max(0, size - Number(m[2]));
			}
		}
		if (!m || start > end || start >= size) {
			return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
		}
		status = 206;
		headers['content-range'] = `bytes ${start}-${end}/${size}`;
	}
	headers['content-length'] = String(end - start + 1);
	if (request.method === 'HEAD') return new Response(null, { status, headers });
	const stream = Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream;
	return new Response(stream, { status, headers });
};

export const HEAD = GET;
