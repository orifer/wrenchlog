/**
 * One save per tap. SvelteKit's `enhance`, plus a guard: while a form is being
 * sent, another submit of the same form is ignored, so a double tap on Save
 * can't log a service twice. The root layout marks a form as sending when it
 * is submitted (`guardSubmit`); this wrapper clears the mark once the answer
 * has been handled, or at once when the submit is cancelled.
 */

import { enhance as kitEnhance } from '$app/forms';
import { formatBytes } from './limits';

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
		showRefusal(form, undefined);
		return async (result) => {
			try {
				let refusal: string | undefined;
				if (result.result.type === 'error' && result.result.status === 422) {
					// The server refused to store a value: keep what was typed and say why.
					refusal = (result.result.error as { message?: string }).message ?? 'Nothing was saved.';
				} else if (loginRanOut(result.result)) {
					// Going to the login now would lose what was typed.
					refusal = LOGIN_RAN_OUT;
				}
				if (refusal) {
					showRefusal(form, refusal);
					// The page's own handler still runs (to clear a "busy" state, say),
					// but nothing is updated, so the form stays as it is.
					if (after) await after({ ...result, update: async () => {} });
				} else if (after) await after(result);
				else await result.update();
			} finally {
				delete form.dataset[SENDING];
			}
		};
	});
}

export const LOGIN_RAN_OUT =
	'Your login ran out, so this wasn’t saved. Log in again in another tab, then save here again.';

/** The server sent the form to the login page because the login ran out (see hooks.server.ts). */
function loginRanOut(result: { type: string; location?: string }): boolean {
	if (result.type !== 'redirect' || !result.location) return false;
	const to = new URL(result.location, location.href);
	return to.pathname === '/login' && to.searchParams.has('expired');
}

/** Shows, replaces or (with no message) removes the refusal note above the form's Save button. */
function showRefusal(form: HTMLFormElement, message: string | undefined) {
	let note = form.querySelector<HTMLParagraphElement>(':scope p.form-refused');
	if (!message) {
		note?.remove();
		return;
	}
	if (!note) {
		note = document.createElement('p');
		note.className = 'form-refused';
		note.setAttribute('role', 'alert');
		const submit = form.querySelector('[type="submit"]');
		const anchor = submit?.closest('form > *') ?? null;
		form.insertBefore(note, anchor);
	}
	note.textContent = message;
}

/**
 * Listens for every form submit on the page, before the form's own handlers.
 * A POST form already being sent is not sent again. Forms that open elsewhere
 * (downloads, a new tab) are left alone.
 */
export function guardSubmit(event: SubmitEvent) {
	const form = event.target;
	if (!(form instanceof HTMLFormElement) || form.method !== 'post') return;
	if (fileTooLarge(form)) {
		event.preventDefault();
		event.stopImmediatePropagation();
		return;
	}
	const target = event.submitter?.getAttribute('formtarget') ?? form.target;
	if (target && target !== '_self') return;
	if (form.dataset[SENDING]) {
		event.preventDefault();
		event.stopImmediatePropagation();
		return;
	}
	form.dataset[SENDING] = '1';
}

/**
 * Checks the chosen files before anything is sent: each against its field's
 * `data-max-bytes`, and all of them against the server's upload limit (set
 * on the page as `data-upload-limit`) unless the form is `data-streamed`. A file too large gets a message on its
 * field instead of a long upload that fails.
 */
function fileTooLarge(form: HTMLFormElement): boolean {
	const inputs = [...form.querySelectorAll<HTMLInputElement>('input[type="file"]')];
	if (!inputs.length) return false;
	// A form marked data-streamed is sent piece by piece, so only its fields' own limits apply.
	const limit =
		(form.dataset.streamed === undefined && Number(document.documentElement.dataset.uploadLimit)) ||
		Infinity;
	let total = 0;
	for (const input of inputs) {
		input.setCustomValidity('');
		for (const file of input.files ?? []) {
			total += file.size;
			const max = Number(input.dataset.maxBytes) || Infinity;
			const most = Math.min(max, limit);
			if (file.size > most || total > limit) {
				const message = `This file is ${formatBytes(file.size)}; the most that can be sent is ${formatBytes(most)}.`;
				input.setCustomValidity(message);
				input.addEventListener('change', () => input.setCustomValidity(''), { once: true });
				input.reportValidity();
				return true;
			}
		}
	}
	return false;
}

/** A page shown again from the back/forward cache starts with no form sending. */
export function clearSending() {
	for (const form of document.querySelectorAll<HTMLFormElement>('form[data-sending]'))
		delete form.dataset[SENDING];
}
