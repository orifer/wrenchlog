import type { Handle } from '@sveltejs/kit/hooks';
import { parseTheme, THEME_COOKIE, themeColorMeta } from '#lib/theme.js';

export const handle: Handle = async ({ event, resolve }) => {
	// The theme is applied on the server so the page never flashes the wrong colours.
	const theme = parseTheme(event.cookies.get(THEME_COOKIE));
	event.locals.theme = theme;

	return resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('%wl.theme%', theme).replace('%wl.theme-color%', themeColorMeta(theme))
	});
};
