/**
 * One short confirmation after a save (U10): a line of text above the tabs
 * for four seconds. Forms ask for it with `data-saved="…"`; the shared
 * `enhance` shows it once the save went through.
 */

const SHOWN_MS = 4000;

let current = $state<{ text: string; key: number } | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;

export const toast = {
	get current() {
		return current;
	}
};

export function showToast(text: string) {
	current = { text, key: Date.now() };
	clearTimeout(timer);
	timer = setTimeout(() => (current = null), SHOWN_MS);
}
