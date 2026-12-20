<script lang="ts">
	import { replaceState } from '$app/navigation';
	import { page as current } from '$app/state';
	import { resolve } from '$app/paths';
	import { Icon, PdfViewer } from '#lib';
	import { blockTitle } from '#lib/domain/notebook.js';
	import { findPage, pageLabel } from '#lib/domain/page-labels.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const doc = $derived(data.document);
	// svelte-ignore state_referenced_locally
	let page = $state(data.page);
	// svelte-ignore state_referenced_locally
	let pageCount = $state(data.document.pageCount);
	let zoom = $state(1);
	let goTo = $state('');
	let goError = $state(false);
	// svelte-ignore state_referenced_locally
	let added = $state(data.added);

	const ZOOMS = [1, 1.5, 2, 3];
	const label = $derived(pageLabel(page, doc.pageLabels));
	const back = $derived(
		data.returnTo
			? data.returnTo
			: data.block
				? resolve('/v/[slug]/(tabs)/notebook', { slug: data.slug })
				: resolve('/v/[slug]/documents', { slug: data.slug })
	);

	// Keep the page in the address, so reloading or sharing it opens the same page.
	// "added" is shown once: reloading doesn't show it again.
	$effect(() => {
		const url = new URL(current.url.href);
		if (url.searchParams.get('page') === String(page) && !url.searchParams.has('added')) return;
		url.searchParams.set('page', String(page));
		url.searchParams.delete('added');
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the same page, with ?page changed
		void replaceState(url, {});
	});

	function show(n: number) {
		page = Math.min(Math.max(1, n), pageCount);
		goError = false;
		added = undefined;
		window.scrollTo({ top: 0 });
	}

	function submitGoTo(event: SubmitEvent) {
		event.preventDefault();
		const n = findPage(goTo, doc.pageLabels, pageCount);
		if (n) {
			show(n);
			goTo = '';
			(document.activeElement as HTMLElement | null)?.blur();
		} else goError = true;
	}

	// Swipe left or right to turn the page, when not zoomed in.
	let startX = 0;
	let startY = 0;
	function down(e: PointerEvent) {
		startX = e.clientX;
		startY = e.clientY;
	}
	function up(e: PointerEvent) {
		if (zoom > 1) return;
		const dx = e.clientX - startX;
		if (Math.abs(dx) > 60 && Math.abs(e.clientY - startY) < 50) show(page + (dx < 0 ? 1 : -1));
	}

	function key(e: KeyboardEvent) {
		if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
		if (e.key === 'ArrowRight') show(page + 1);
		if (e.key === 'ArrowLeft') show(page - 1);
	}
</script>

<svelte:window onkeydown={key} />

<svelte:head>
	<title>{doc.title}, p. {label} · Wrenchlog</title>
</svelte:head>

<div class="reader">
	<header class="bar top">
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- back is resolved, or a checked notebook path -->
		<a class="icon" href={back} aria-label="Back">
			<svg
				width="22"
				height="22"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.4"
				aria-hidden="true"
			>
				<path d="m15 18-6-6 6-6" />
			</svg>
		</a>
		<!-- The title, where you are, and two icon buttons (U18). -->
		<div class="heading">
			<h1 class="title">{doc.title}</h1>
			<p class="where-top muted small num">
				p. {label}{label !== String(page) ? `\u00a0· ${page} of ${pageCount}` : ` of ${pageCount}`}
			</p>
		</div>
		<a
			class="icon"
			href="{resolve('/v/[slug]/notebook/new', { slug: data.slug })}?document={doc.id}&page={page}"
			aria-label="Add to notebook"
			title="Add to notebook"
		>
			<Icon name="bookmark-plus" size={22} />
		</a>
		<a
			class="icon"
			href={resolve('/v/[slug]/documents/[id]/edit', { slug: data.slug, id: doc.id })}
			aria-label="Document settings"
			title="Document settings"
		>
			<Icon name="sliders" size={22} />
		</a>
	</header>

	{#if added}
		<p class="bookmark added small" role="status">
			<span class="muted">Added:</span>
			<strong>{blockTitle(added)}</strong> ·
			<a href={resolve('/v/[slug]/notebook/[id]', { slug: data.slug, id: added.id })}>View</a>
		</p>
	{:else if data.block}
		<p class="bookmark small">
			<span class="muted">Bookmark:</span>
			<strong>{blockTitle(data.block)}</strong> ·
			<a href={resolve('/v/[slug]/notebook/[id]', { slug: data.slug, id: data.block.id })}>
				Details
			</a>
		</p>
	{/if}

	<div class="pages" onpointerdown={down} onpointerup={up} role="presentation">
		<PdfViewer
			url={resolve('/v/[slug]/documents/[id]/file', { slug: data.slug, id: doc.id })}
			bind:page
			bind:pageCount
			{zoom}
		/>
	</div>

	<nav class="bar bottom" aria-label="Pages">
		<button
			class="icon"
			onclick={() => show(page - 1)}
			disabled={page <= 1}
			aria-label="Previous page"
		>
			<svg
				width="22"
				height="22"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.4"
				aria-hidden="true"
			>
				<path d="m15 18-6-6 6-6" />
			</svg>
		</button>
		<form class="goto" onsubmit={submitGoTo}>
			<label class="visually-hidden" for="goto">Go to page</label>
			<input
				id="goto"
				class="num"
				class:invalid={goError}
				bind:value={goTo}
				placeholder="p. {label}"
				inputmode={doc.pageLabels.length ? 'decimal' : 'numeric'}
				enterkeyhint="go"
				autocomplete="off"
				aria-invalid={goError || undefined}
			/>
			<span class="where muted small num" aria-live="polite">
				{#if goError}<span class="error">No such page</span>{:else}{page} / {pageCount}{/if}
			</span>
		</form>
		<button
			class="icon"
			onclick={() => show(page + 1)}
			disabled={page >= pageCount}
			aria-label="Next page"
		>
			<svg
				width="22"
				height="22"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.4"
				aria-hidden="true"
			>
				<path d="m9 18 6-6-6-6" />
			</svg>
		</button>
		<div class="zoom">
			<button
				class="icon"
				onclick={() => (zoom = ZOOMS[Math.max(0, ZOOMS.indexOf(zoom) - 1)])}
				disabled={zoom === ZOOMS[0]}
				aria-label="Zoom out"
			>
				−
			</button>
			<button
				class="icon"
				onclick={() => (zoom = ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.indexOf(zoom) + 1)])}
				disabled={zoom === ZOOMS[ZOOMS.length - 1]}
				aria-label="Zoom in"
			>
				+
			</button>
		</div>
	</nav>
</div>

<style>
	.reader {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		background: var(--bg);
	}

	.bar {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		background: var(--nav);
		z-index: 2;
	}

	.top {
		position: sticky;
		top: 0;
		border-bottom: 1px solid var(--line);
		padding-top: max(var(--space-2), env(safe-area-inset-top));
	}

	.bottom {
		position: sticky;
		bottom: 0;
		border-top: 1px solid var(--line);
		padding-bottom: max(var(--space-2), env(safe-area-inset-bottom));
	}

	.heading {
		flex: 1;
		min-width: 0;
	}

	.where-top {
		margin: 0;
	}

	.title {
		margin: 0;
		font-family: var(--font-body);
		font-size: var(--text-md);
		font-weight: 600;
		text-transform: none;
		letter-spacing: normal;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.icon {
		display: grid;
		place-items: center;
		flex: none;
		width: var(--touch);
		height: var(--touch);
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--text);
		font-size: var(--text-lg);
		font-weight: 600;
		cursor: pointer;
	}

	.icon:disabled {
		opacity: 0.35;
		cursor: default;
	}

	a.icon {
		border: 0;
		background: transparent;
	}

	.bookmark {
		padding: var(--space-2) var(--space-4);
		background: var(--soon-bg);
		border-bottom: 1px solid var(--line);
	}

	.pages {
		flex: 1;
		padding: var(--space-3);
		touch-action: pan-x pan-y pinch-zoom;
	}

	.goto {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		min-width: 0;
	}

	.goto input {
		width: 100%;
		max-width: 9rem;
		min-height: 36px;
		padding: 0 var(--space-2);
		border-radius: var(--radius-sm);
		border: 1.5px solid var(--field-line);
		background: var(--surface);
		color: var(--text);
		font: inherit;
		text-align: center;
	}

	.goto input::placeholder {
		color: var(--text);
	}

	.goto input.invalid {
		border-color: var(--overdue-ink);
	}

	.where {
		line-height: 1.4;
	}

	.error {
		color: var(--overdue-ink);
	}

	.zoom {
		display: flex;
		gap: var(--space-1);
		margin-left: var(--space-1);
	}
</style>
