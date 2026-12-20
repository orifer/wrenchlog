import { documentSize } from '#lib/server/documents.js';
import { TUNNEL_UPLOAD_BYTES } from '#lib/server/transfer.js';
import type { PageServerLoad } from './$types';

/**
 * The export page. The sizes say about how large the Wrenchlog file will be
 * with the boxes ticked: files travel as base64, a third larger. The app
 * imports any size, but Cloudflare's free plan refuses uploads over 100 MB.
 */
export const load: PageServerLoad = async ({ parent, params }) => {
	const { file } = await parent();
	let documents = 0;
	for (const d of file.documents) documents += (await documentSize(params.slug, d.id)) ?? 0;
	const attachments = file.services.flatMap((s) => s.attachments);
	return {
		sizes: {
			vehicle: JSON.stringify(file).length,
			images: file.images.reduce((sum, i) => sum + i.bytes, 0),
			documents,
			attachments: attachments.reduce((sum, a) => sum + a.bytes, 0)
		},
		attachmentCount: attachments.length,
		tunnelLimit: TUNNEL_UPLOAD_BYTES
	};
};
