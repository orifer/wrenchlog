import { error, isHttpError, json } from '@sveltejs/kit';
import { rm } from 'node:fs/promises';
import { isSameOriginForm } from '#lib/server/request-origin.js';
import { ImportError, storeImport } from '#lib/server/transfer.js';
import { importFolder, readImportStream } from '#lib/server/transfer-stream.js';
import type { RequestHandler } from './$types';

/**
 * Imports a Wrenchlog file sent as the whole request body (the garage page
 * does this when the browser runs scripts). The file is read as it arrives,
 * so its size is limited only by what reaches the app, not by memory.
 */
export const POST: RequestHandler = async ({ request }) => {
	// Not a form post, so the form check in hooks.server.ts doesn't cover it.
	if (!isSameOriginForm(request, process.env.ORIGIN)) error(403, 'Sent from another site.');
	if (!request.body) return json({ error: 'Choose a Wrenchlog file to import' }, { status: 400 });

	const dir = await importFolder();
	try {
		const imported = await readImportStream(request.body, dir);
		const slug = await storeImport(imported);
		return json({ slug });
	} catch (e) {
		if (e instanceof ImportError) return json({ error: e.message }, { status: 400 });
		if (isHttpError(e) && e.status === 413) {
			return json(
				{
					error:
						'This file is larger than the server accepts. Raise its BODY_SIZE_LIMIT setting, or export the vehicle without documents.'
				},
				{ status: 413 }
			);
		}
		throw e;
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
};
