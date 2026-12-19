import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, normalize } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';

/**
 * PDF.js loads some files at run time from a folder: decoders for scanned pages
 * (JBIG2, JPEG 2000) as WebAssembly, the standard fonts, character maps and
 * colour profiles. They're shipped with the app under a versioned path, so
 * nothing is fetched from another site.
 */
const pdfjsRoot = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));
const pdfjsVersion = (
	JSON.parse(readFileSync(join(pdfjsRoot, 'package.json'), 'utf8')) as {
		version: string;
	}
).version;
const PDFJS_ASSETS = `_app/immutable/pdfjs-${pdfjsVersion}/`;
const PDFJS_FOLDERS = ['wasm', 'standard_fonts', 'cmaps', 'iccs'];

function pdfjsAssets(): Plugin {
	return {
		name: 'wrenchlog-pdfjs-assets',
		configureServer(server) {
			server.middlewares.use((req, res, next) => {
				const path = decodeURIComponent((req.url ?? '').split('?')[0]);
				if (!path.startsWith('/' + PDFJS_ASSETS)) return next();
				const rel = normalize(path.slice(PDFJS_ASSETS.length + 1));
				if (rel.startsWith('..') || !PDFJS_FOLDERS.includes(rel.split(/[/\\]/)[0])) return next();
				try {
					res.end(readFileSync(join(pdfjsRoot, rel)));
				} catch {
					next();
				}
			});
		},
		generateBundle() {
			if (this.environment.name !== 'client') return;
			for (const folder of PDFJS_FOLDERS) {
				for (const name of readdirSync(join(pdfjsRoot, folder))) {
					if (name.startsWith('LICENSE')) continue;
					this.emitFile({
						type: 'asset',
						fileName: `${PDFJS_ASSETS}${folder}/${name}`,
						source: readFileSync(join(pdfjsRoot, folder, name))
					});
				}
			}
		}
	};
}

export default defineConfig({
	define: {
		__APP_VERSION__: JSON.stringify(process.env.APP_VERSION || 'dev'),
		__PDFJS_ASSETS__: JSON.stringify('/' + PDFJS_ASSETS)
	},
	plugins: [
		pdfjsAssets(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter(),
			// The app is opened at its public URL and at its local address, but SvelteKit's
			// check only knows one. hooks.server.ts checks form posts against both instead.
			csrf: { trustedOrigins: ['*'] },
			// Only the app's own files run or load. SvelteKit adds a hash or nonce for
			// its own inline script. PDF.js needs WebAssembly for scanned pages, a
			// worker, and blob: and data: pictures; Svelte sets inline styles.
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self', 'wasm-unsafe-eval'],
					'style-src': ['self', 'unsafe-inline'],
					'img-src': ['self', 'data:', 'blob:'],
					'font-src': ['self', 'data:'],
					'connect-src': ['self'],
					'worker-src': ['self', 'blob:'],
					'manifest-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
