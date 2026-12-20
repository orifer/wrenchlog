import { getSettings } from '#lib/server/settings.js';
import type { LayoutServerLoad } from './$types';

/** Only the number and date format: this runs on the login page too. */
export const load: LayoutServerLoad = async () => ({ format: (await getSettings()).format });
