export const THEMES = ['light', 'dark', 'auto'] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = 'wl-theme';
export const DEFAULT_THEME: Theme = 'light';

/** Reads a stored theme choice. Anything unknown falls back to the light default. */
export function parseTheme(value: string | null | undefined): Theme {
	return THEMES.find((theme) => theme === value) ?? DEFAULT_THEME;
}

const PAPER_BG = '#F3EFE6';
const WORKSHOP_BG = '#121212';

/** The browser bar colour for a theme. "auto" follows the device. */
export function themeColorMeta(theme: Theme): string {
	if (theme === 'light') return `<meta name="theme-color" content="${PAPER_BG}" />`;
	if (theme === 'dark') return `<meta name="theme-color" content="${WORKSHOP_BG}" />`;
	return (
		`<meta name="theme-color" content="${PAPER_BG}" media="(prefers-color-scheme: light)" />` +
		`<meta name="theme-color" content="${WORKSHOP_BG}" media="(prefers-color-scheme: dark)" />`
	);
}
