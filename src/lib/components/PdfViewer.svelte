<script lang="ts">
	import { onMount } from 'svelte';
	import type {
		PDFDocumentLoadingTask,
		PDFDocumentProxy,
		RenderTask
	} from 'pdfjs-dist/legacy/build/pdf.mjs';
	import { documentOptions, loadPdfJs } from '../pdf';

	/**
	 * Shows one page of a PDF at a time, fitted to the width, with zoom. Only
	 * the parts of the file needed for the page are downloaded.
	 */
	let {
		url,
		page = $bindable(1),
		pageCount = $bindable(1),
		zoom = 1
	}: { url: string; page?: number; pageCount?: number; zoom?: number } = $props();

	let box = $state<HTMLDivElement>();
	let canvas = $state<HTMLCanvasElement>();
	let doc = $state<PDFDocumentProxy>();
	let problem = $state('');
	let loading = $state(true);
	let width = $state(0);
	let task: RenderTask | undefined;
	let loadingTask: PDFDocumentLoadingTask | undefined;

	onMount(() => {
		let cancelled = false;
		const observer = new ResizeObserver(([entry]) => (width = Math.floor(entry.contentRect.width)));
		if (box) observer.observe(box);
		void (async () => {
			try {
				const pdfjs = await loadPdfJs();
				loadingTask = pdfjs.getDocument({
					...documentOptions(),
					url,
					// Fetch byte ranges for the pages shown instead of the whole file.
					disableAutoFetch: true,
					disableStream: true,
					rangeChunkSize: 256 * 1024
				});
				const loaded = await loadingTask.promise;
				if (cancelled) return;
				doc = loaded;
				pageCount = loaded.numPages;
				if (page > pageCount) page = pageCount;
			} catch {
				problem = "The document couldn't be opened.";
				loading = false;
			}
		})();
		return () => {
			cancelled = true;
			observer.disconnect();
			task?.cancel();
			void loadingTask?.destroy();
		};
	});

	$effect(() => {
		if (doc && canvas && width > 0) void render(doc, canvas, page, width, zoom);
	});

	async function render(
		d: PDFDocumentProxy,
		c: HTMLCanvasElement,
		n: number,
		w: number,
		z: number
	) {
		task?.cancel();
		loading = true;
		try {
			const p = await d.getPage(Math.min(Math.max(1, n), d.numPages));
			const fit = w / p.getViewport({ scale: 1 }).width;
			const ratio = Math.min(window.devicePixelRatio || 1, 3);
			const viewport = p.getViewport({ scale: fit * z * ratio });
			// Huge canvases fail on phones; stay under about 16 million pixels.
			const limit = Math.min(1, Math.sqrt(16_000_000 / (viewport.width * viewport.height)));
			const shown = p.getViewport({ scale: fit * z * ratio * limit });
			c.width = Math.floor(shown.width);
			c.height = Math.floor(shown.height);
			c.style.width = `${Math.floor(w * z)}px`;
			task = p.render({ canvas: c, viewport: shown });
			await task.promise;
			problem = '';
			// Warm up the next page while this one is read.
			if (n < d.numPages) void d.getPage(n + 1);
		} catch (error) {
			if ((error as Error)?.name !== 'RenderingCancelledException')
				problem = "This page couldn't be shown.";
		} finally {
			loading = false;
		}
	}
</script>

<div class="viewer" bind:this={box}>
	<div class="sheet" class:zoomed={zoom > 1}>
		<canvas bind:this={canvas} aria-label="Page {page} of {pageCount}"></canvas>
	</div>
	{#if loading}<p class="status muted small" aria-live="polite">Loading…</p>{/if}
	{#if problem}<p class="status error small" role="alert">{problem}</p>{/if}
</div>

<style>
	.viewer {
		position: relative;
		width: 100%;
	}

	.sheet {
		overflow-x: auto;
		-webkit-overflow-scrolling: touch;
	}

	canvas {
		display: block;
		max-width: none;
		background: #fff;
		box-shadow: 0 1px 6px rgb(0 0 0 / 0.18);
	}

	.sheet:not(.zoomed) canvas {
		margin: 0 auto;
	}

	.status {
		position: absolute;
		top: var(--space-3);
		left: 50%;
		transform: translateX(-50%);
		padding: var(--space-1) var(--space-3);
		border-radius: 999px;
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.error {
		color: var(--overdue-ink);
	}
</style>
