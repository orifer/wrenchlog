/**
 * One save per tap. SvelteKit's `enhance`, plus a guard: while a form is being
 * sent, another submit of the same form is ignored, so a double tap on Save
 * can't log a service twice. The root layout marks a form as sending when it
 * is submitted (`guardSubmit`); this wrapper clears the mark once the answer
 * has been handled, or at once when the submit is cancelled.
 */

import { enhance as kitEnhance } from '$app/forms';

type SubmitFunction = NonNullable<Parameters<typeof kitEnhance>[1]>;

const SENDING = 'sending';

export function enhance(form: HTMLFormElement, submit: SubmitFunction = () => {}) {
	return kitEnhance(form, async (input) => {
		let cancelled = false;
		const after = await submit({
			...input,
			cancel: () => {
				cancelled = true;
				input.cancel();
			}
		});
		if (cancelled) {
			delete form.dataset[SENDING];
			return;
		}
		return async (result) => {
			try {
				if (after) await after(result);
				else await result.update();
			} finally {
				delete form.dataset[SENDING];
			}
		};
	});
}

/**
 * Listens for every form submit on the page, before the form's own handlers.
 * A POST form already being sent is not sent again. Forms that open elsewhere
 * (downloads, a new tab) are left alone.
 */
export function guardSubmit(event: SubmitEvent) {
	const form = event.target;
	if (!(form instanceof HTMLFormElement) || form.method !== 'post') return;
	const target = event.submitter?.getAttribute('formtarget') ?? form.target;
	if (target && target !== '_self') return;
	if (form.dataset[SENDING]) {
		event.preventDefault();
		event.stopImmediatePropagation();
		return;
	}
	form.dataset[SENDING] = '1';
}

/** A page shown again from the back/forward cache starts with no form sending. */
export function clearSending() {
	for (const form of document.querySelectorAll<HTMLFormElement>('form[data-sending]'))
		delete form.dataset[SENDING];
}
