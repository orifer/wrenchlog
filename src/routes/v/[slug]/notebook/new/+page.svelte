<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Icon, PageHeader } from '#lib';
	import { BLOCK_KINDS } from '#lib/domain/notebook.js';
	import { pageText } from '#lib/domain/page-labels.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	/** Section and task chosen before, passed on to the form. */
	const carry = $derived(page.url.search);
	const section = $derived(
		data.file.sections.find((s) => s.id === page.url.searchParams.get('section'))
	);
	const task = $derived(data.file.tasks.find((t) => t.id === page.url.searchParams.get('task')));
	const kinds = BLOCK_KINDS.filter((k) => !k.later);
	const noDocuments = $derived(data.file.documents.length === 0);

	/** Opened from the viewer: the page that the new block comes from. */
	const fromDocument = $derived(
		data.file.documents.find((d) => d.id === page.url.searchParams.get('document'))
	);
	const fromPage = $derived.by(() => {
		const n = Number(page.url.searchParams.get('page'));
		return fromDocument && Number.isInteger(n) && n >= 1 && n <= fromDocument.pageCount
			? n
			: undefined;
	});
	const fromViewer = $derived(fromDocument && fromPage ? fromDocument : undefined);
	const typed = $derived(fromViewer ? kinds.filter((k) => k.type !== 'manualPage') : kinds);
	const viewerHref = $derived(
		fromViewer
			? `${resolve('/v/[slug]/documents/[id]', { slug: data.slug, id: fromViewer.id })}?page=${fromPage}`
			: undefined
	);
</script>

<svelte:head>
	<title>Add a block · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader
	title={fromViewer ? 'Add to notebook' : 'Add a block'}
	back={viewerHref ?? resolve('/v/[slug]/(tabs)/notebook', { slug: data.slug })}
/>

<main class="page">
	{#if section || task}
		<p class="muted small">
			{#if section}To <strong>{section.name}</strong>{/if}{#if section && task},
			{/if}{#if task}linked to <strong>{task.name}</strong>{/if}
		</p>
	{/if}
	{#if fromViewer && fromPage}
		<p class="muted small">
			From <strong>{fromViewer.title}, {pageText(fromPage, fromViewer.pageLabels)}</strong>
		</p>
		<ul class="kinds featured">
			<li>
				<a
					href="{resolve('/v/[slug]/notebook/new/[type]', {
						slug: data.slug,
						type: 'manualPage'
					})}{carry}"
				>
					<span class="tile"><Icon name="bookmark-plus" size={22} /></span>
					<span class="name">Bookmark this page</span>
					<span class="hint">Open it from the notebook in one tap</span>
				</a>
			</li>
			<li>
				<a
					href="{resolve('/v/[slug]/documents/[id]/crop', {
						slug: data.slug,
						id: fromViewer.id
					})}{carry}"
				>
					<span class="tile"><Icon name="image" size={22} /></span>
					<span class="name">Crop part of the page</span>
					<span class="hint">A figure or table, kept as a picture</span>
				</a>
			</li>
		</ul>
		<h2 class="label">Or type it in</h2>
	{/if}
	<ul class="kinds">
		{#each typed as k (k.type)}
			<li>
				{#if k.type === 'manualPage' && noDocuments}
					<a href={resolve('/v/[slug]/documents', { slug: data.slug })}>
						<span class="tile"><Icon name={k.icon} size={22} /></span>
						<span class="name">{k.name}</span>
						<span class="hint">Upload a manual first</span>
					</a>
				{:else}
					<a
						href="{resolve('/v/[slug]/notebook/new/[type]', {
							slug: data.slug,
							type: k.type
						})}{carry}"
					>
						<span class="tile"><Icon name={k.icon} size={22} /></span>
						<span class="name">{k.name}</span>
						<span class="hint">{k.hint}</span>
					</a>
				{/if}
			</li>
		{/each}
	</ul>
</main>

<style>
	.page {
		gap: var(--space-4);
	}

	.kinds {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.kinds a {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		height: 100%;
		padding: var(--space-4);
		border-radius: var(--radius-lg);
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--text);
		text-decoration: none;
	}

	@media (hover: hover) {
		.kinds a:hover {
			border-color: var(--muted);
		}
	}

	.label {
		margin-top: var(--space-2);
	}
	/* Each kind's line icon on a small tile (U6). */
	.tile {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		margin-bottom: var(--space-2);
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		background: var(--bg);
		color: var(--text);
	}

	.name {
		font-weight: 600;
	}

	.hint {
		font-size: var(--text-xs);
		color: var(--muted);
		line-height: 1.35;
	}
</style>
