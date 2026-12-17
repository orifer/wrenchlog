import { describe, expect, it } from 'vitest';
import { parseTheme, themeColorMeta } from './theme';

describe('parseTheme', () => {
	it('accepts the three choices', () => {
		expect(parseTheme('light')).toBe('light');
		expect(parseTheme('dark')).toBe('dark');
		expect(parseTheme('auto')).toBe('auto');
	});

	it('falls back to light for missing or unknown values', () => {
		expect(parseTheme(undefined)).toBe('light');
		expect(parseTheme(null)).toBe('light');
		expect(parseTheme('')).toBe('light');
		expect(parseTheme('sepia')).toBe('light');
	});
});

describe('themeColorMeta', () => {
	it('matches the page background of each theme', () => {
		expect(themeColorMeta('light')).toContain('#F3EFE6');
		expect(themeColorMeta('dark')).toContain('#121212');
		expect(themeColorMeta('auto')).toContain('prefers-color-scheme: dark');
	});
});
