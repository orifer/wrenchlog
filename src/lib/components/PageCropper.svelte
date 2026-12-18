<script lang="ts">
	import { onMount } from 'svelte';
	import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
	import { openPdf } from '../pdf';
	import { shrinkImage } from '../shrink-image';

	/**
	 * One page of a PDF with a box to drag over the part to keep: move it by
	 * its middle, resize it by its corners, or draw a new one. crop() renders
	 * that part sharply, as a picture ready to upload.
	 */
	let { url, page, name = 'page' }: { url: string; page: number; name?: string } = $props();

	/** The box, as fractions of the page's width and height. */
	type Box = { x: number; y: number; w: number; h: number };
	const MIN = 0.04;
	const WHOLE: Box = { x: 0, y: 0, w: 1, h: 1 };

	let box = $state<Box>({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
	let holder = $state<HTMLDivElement>();
	let canvas = $state<HTMLCanvasElement>();
	let width = $state(0);
	let doc = $state<PDFDocumentProxy>();
	let loading = $state(true);
	let problem = $state('');
	let loadingTask: PDFDocumentLoadingTask | undefined;

	onMount(() => {
		let cancelled = false;
		const observer = new ResizeObserver(([e]) => (width = Math.floor(e.contentRect.width)));
		if (holder) observer.observe(holder);
		void (async () => {
			try {
				loadingTask = await openPdf(url);
				const loaded = await loadingTask.promise;
				if (!cancelled) doc = loaded;
			} catch {
				problem = "The document couldn't be opened.";
				loading = false;
			}
		})();
		return () => {
			cancelled = true;
			observer.disconnect();
			void loadingTask?.destroy();
		};
	});

	$effect(() => {
		if (doc && canvas && width > 0) void show(doc, canvas, width);
	});

	async function show(d: PDFDocumentProxy, c: HTMLCanvasElement, w: number) {
		loading = true;
		try {
			const p = await d.getPage(page);
			const base = p.getViewport({ scale: 1 });
			// The whole page on screen, so every corner of the box can be reached.
			w = Math.floor(Math.min(w, (window.innerHeight * 0.75 * base.width) / base.height));
			const fit = w / base.width;
			const ratio = Math.min(window.devicePixelRatio || 1, 3);
			const viewport = p.getViewport({ scale: fit * ratio });
			c.width = Math.floor(viewport.width);
			c.height = Math.floor(viewport.height);
			c.style.width = `${w}px`;
			await p.render({ canvas: c, viewport }).promise;
			problem = '';
		} catch {
			problem = "This page couldn't be shown.";
		} finally {
			loading = false;
		}
	}

	export function wholePage() {
		box = { ...WHOLE };
	}

	/** The part in the box, rendered at up to 2000 px on its longest side. */
	export async function crop(): Promise<File> {
		if (!doc) throw new Error('The page is still loading');
		const p = await doc.getPage(page);
		const base = p.getViewport({ scale: 1 });
		const w = box.w * base.width;
		const h = box.h * base.height;
		const scale = Math.min(2000 / Math.max(w, h), 4);
		const viewport = p.getViewport({
			scale,
			offsetX: -box.x * base.width * scale,
			offsetY: -box.y * base.height * scale
		});
		const c = document.createElement('canvas');
		c.width = Math.max(1, Math.round(w * scale));
		c.height = Math.max(1, Math.round(h * scale));
		await p.render({ canvas: c, viewport, background: '#ffffff' }).promise;
		const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/png'));
		if (!blob) throw new Error("The picture couldn't be made");
		// Line drawings stay PNG; large crops become JPEG, like any other picture.
		return shrinkImage(new File([blob], `${name}.png`, { type: 'image/png' }));
	}

	// Dragging: what is held, and where it started.
	type Hold = 'move' | 'new' | 'nw' | 'ne' | 'sw' | 'se';
	let hold: Hold | undefined;
	let start = { px: 0, py: 0, box: { ...WHOLE } };

	const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

	function at(e: PointerEvent) {
		const r = holder!.getBoundingClientRect();
		const sheet = canvas!.getBoundingClientRect();
		return {
			px: clamp((e.clientX - sheet.left) / sheet.width),
			py: clamp((e.clientY - sheet.top) / (sheet.height || r.height))
		};
	}

	function down(e: PointerEvent, what: Hold) {
		e.preventDefault();
		e.stopPropagation();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		hold = what;
		start = { ...at(e), box: { ...box } };
		if (what === 'new') box = { x: start.px, y: start.py, w: 0, h: 0 };
	}

	function move(e: PointerEvent) {
		if (!hold) return;
		const { px, py } = at(e);
		const b = start.box;
		if (hold === 'move') {
			box = {
				...b,
				x: clamp(b.x + px - start.px, 0, 1 - b.w),
				y: clamp(b.y + py - start.py, 0, 1 - b.h)
			};
		} else if (hold === 'new') {
			box = {
				x: Math.min(px, start.px),
				y: Math.min(py, start.py),
				w: Math.abs(px - start.px),
				h: Math.abs(py - start.py)
			};
		} else {
			// A corner: the opposite corner stays put.
			const left = hold === 'nw' || hold === 'sw';
			const top = hold === 'nw' || hold === 'ne';
			const fx = left ? b.x + b.w : b.x;
			const fy = top ? b.y + b.h : b.y;
			const x = left ? Math.min(px, fx - MIN) : fx;
			const y = top ? Math.min(py, fy - MIN) : fy;
			box = {
				x,
				y,
				w: left ? fx - x : Math.max(MIN, px - fx),
				h: top ? fy - y : Math.max(MIN, py - fy)
			};
		}
	}

	function up() {
		if (hold === 'new' && (box.w < MIN || box.h < MIN)) box = { ...start.box };
		hold = undefined;
	}

	const pct = (v: number) => `${(v * 100).toFixed(3)}%`;
</script>

<div class="cropper" bind:this={holder}>
	<div class="sheet">
		<canvas bind:this={canvas} aria-label="Page {page}"></canvas>
		{#if doc && !problem}
			<div
				class="area"
				role="presentation"
				onpointerdown={(e) => down(e, 'new')}
				onpointermove={move}
				onpointerup={up}
				onpointercancel={up}
			>
				<div
					class="box"
					role="presentation"
					data-testid="crop-box"
					style:left={pct(box.x)}
					style:top={pct(box.y)}
					style:width={pct(box.w)}
					style:height={pct(box.h)}
					onpointerdown={(e) => down(e, 'move')}
					onpointermove={move}
					onpointerup={up}
					onpointercancel={up}
				>
					{#each ['nw', 'ne', 'sw', 'se'] as const as corner (corner)}
						<span
							class="handle {corner}"
							role="presentation"
							onpointerdown={(e) => down(e, corner)}
							onpointermove={move}
							onpointerup={up}
							onpointercancel={up}
						></span>
					{/each}
				</div>
			</div>
		{/if}
	</div>
	{#if loading}<p class="status muted small" aria-live="polite">Loading…</p>{/if}
	{#if problem}<p class="status error small" role="alert">{problem}</p>{/if}
</div>

<style>
	.cropper {
		position: relative;
		width: 100%;
	}

	.sheet {
		position: relative;
		width: fit-content;
		margin: 0 auto;
	}

	canvas {
		display: block;
		max-width: 100%;
		background: #fff;
		box-shadow: 0 1px 6px rgb(0 0 0 / 0.18);
	}

	.area {
		position: absolute;
		inset: 0;
		overflow: hidden;
		touch-action: none;
		cursor: crosshair;
	}

	.box {
		position: absolute;
		outline: 2px solid var(--accent);
		/* Dims everything outside the box. */
		box-shadow: 0 0 0 100vmax rgb(0 0 0 / 0.45);
		cursor: move;
		touch-action: none;
	}

	.handle {
		position: absolute;
		width: 28px;
		height: 28px;
		margin: -14px;
		touch-action: none;
	}

	.handle::after {
		content: '';
		position: absolute;
		inset: 7px;
		border-radius: 50%;
		background: var(--accent);
		border: 2px solid #fff;
	}

	.nw {
		left: 0;
		top: 0;
		cursor: nwse-resize;
	}

	.ne {
		right: 0;
		top: 0;
		cursor: nesw-resize;
	}

	.sw {
		left: 0;
		bottom: 0;
		cursor: nesw-resize;
	}

	.se {
		right: 0;
		bottom: 0;
		cursor: nwse-resize;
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
</style>
