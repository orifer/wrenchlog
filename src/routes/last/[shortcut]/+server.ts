import { error, redirect } from '@sveltejs/kit';
import { SHORTCUTS, shortcutTarget, type Shortcut } from '#lib/server/last-vehicle.js';
import type { RequestHandler } from './$types';

/** The home-screen shortcuts: a page of the vehicle this device opened last. */
export const GET: RequestHandler = async ({ params, cookies }) => {
	if (!Object.hasOwn(SHORTCUTS, params.shortcut)) error(404, 'Not found');
	redirect(303, await shortcutTarget(cookies, params.shortcut as Shortcut));
};
