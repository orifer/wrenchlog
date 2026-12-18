// See https://svelte.dev/docs/kit/types#app.d.ts
import type { Theme } from '#lib/theme.js';
import type { Session } from '#lib/server/auth/sessions.js';

declare global {
	/** Set at build time from APP_VERSION, "dev" otherwise. */
	const __APP_VERSION__: string;
	/** Where PDF.js finds its decoders, fonts and character maps (see vite.config.ts). */
	const __PDFJS_ASSETS__: string;

	namespace App {
		// interface Error {}
		interface Locals {
			theme: Theme;
			/** The login session, or null when logged out. */
			session: Session | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
