/**
 * PDF.js, loaded only in the browser and only when a PDF is shown or
 * uploaded. The "legacy" build works on older phones too. The worker is
 * served by the app itself, never from another site.
 */

import type * as PdfJs from 'pdfjs-dist/legacy/build/pdf.mjs';

let loading: Promise<typeof PdfJs> | undefined;

export function loadPdfJs(): Promise<typeof PdfJs> {
	loading ??= (async () => {
		const [pdfjs, worker] = await Promise.all([
			import('pdfjs-dist/legacy/build/pdf.mjs'),
			import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')
		]);
		pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
		return pdfjs;
	})();
	return loading;
}

/**
 * Options every document needs: where to find the decoders for scanned pages
 * (JBIG2, JPEG 2000), the standard fonts, character maps and colour profiles.
 * Without them, scanned manuals show blank pages.
 */
export function documentOptions() {
	const at = (folder: string) => new URL(`${__PDFJS_ASSETS__}${folder}/`, location.href).href;
	return {
		wasmUrl: at('wasm'),
		standardFontDataUrl: at('standard_fonts'),
		cMapUrl: at('cmaps'),
		cMapPacked: true,
		iccUrl: at('iccs'),
		// The app's content security policy forbids eval; PDF.js draws fonts without it.
		isEvalSupported: false
	};
}

/** Opens a stored PDF, fetching byte ranges for the pages shown instead of the whole file. */
export async function openPdf(url: string) {
	const pdfjs = await loadPdfJs();
	return pdfjs.getDocument({
		...documentOptions(),
		url,
		disableAutoFetch: true,
		disableStream: true,
		rangeChunkSize: 256 * 1024
	});
}

/** Page count and any page labels of a PDF chosen for upload. */
export async function readPdfInfo(
	file: File
): Promise<{ pageCount: number; labels: string[] | null; title?: string }> {
	const pdfjs = await loadPdfJs();
	const loadingTask = pdfjs.getDocument({
		...documentOptions(),
		data: new Uint8Array(await file.arrayBuffer())
	});
	const doc = await loadingTask.promise;
	try {
		const [labels, meta] = await Promise.all([
			doc.getPageLabels(),
			doc.getMetadata().catch(() => null)
		]);
		const info = meta?.info as { Title?: unknown } | undefined;
		const title =
			typeof info?.Title === 'string' && info.Title.trim() ? info.Title.trim() : undefined;
		return { pageCount: doc.numPages, labels, title };
	} finally {
		await loadingTask.destroy();
	}
}
