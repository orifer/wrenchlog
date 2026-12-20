import { error } from '@sveltejs/kit';
import { findAttachment, readAttachment } from '#lib/server/attachments.js';
import { contentDisposition } from '#lib/server/download.js';
import { requireVehicle } from '#lib/server/vehicle-page.js';
import type { RequestHandler } from './$types';

/**
 * A receipt or photo on a service record, shown in the browser under the name
 * it was uploaded with; ?download saves it instead. Its content never changes,
 * so browsers may keep it. Needs a login, like every page.
 */
export const GET: RequestHandler = async ({ params, url }) => {
	const file = await requireVehicle(params.slug);
	const attachment = findAttachment(file, params.id);
	const bytes = attachment && (await readAttachment(params.slug, attachment.id));
	if (!attachment || !bytes) error(404, 'File not found');
	const kind = url.searchParams.has('download') ? 'attachment' : 'inline';
	const headers: Record<string, string> = {
		'content-type': attachment.mediaType,
		'content-length': String(bytes.length),
		'content-disposition': contentDisposition(kind, attachment.name),
		'cache-control': 'private, max-age=31536000, immutable',
		'x-content-type-options': 'nosniff'
	};
	// Browsers' PDF viewers don't open in a sandbox; pictures can.
	if (attachment.mediaType !== 'application/pdf')
		headers['content-security-policy'] = "default-src 'none'; sandbox";
	return new Response(new Uint8Array(bytes), { headers });
};
