<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Button, NotebookBlock } from '#lib';
	import { search, sortBlocks } from '#lib/domain/notebook.js';
	import { serviceTitle } from '#lib/domain/overview.js';
	import { formatDate, formatDistance } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let searchField = $state<HTMLInputElement>();
	// Arriving from the search button in the header: ready to type.
	$effect(() => {
		if (page.url.searchParams.has('search')) searchField?.focus();
	});

	const file = $derived(data.file);
	const here = $derived(resolve('/v/[slug]/(tabs)/notebook', { slug: data.slug }));
	const query = $derived(page.url.searchParams.get('q')?.trim() ?? '');
	const view = $derived(page.url.searchParams.get('view') ?? '');

	const sections = $derived([...file.sections].sort((a, b) => a.order - b.order));
	const sectionName = $derived(new Map(sections.map((s) => [s.id, s.name])));
	const hasUnsorted = $derived(file.blocks.some((b) => b.sectionId === null));
	const ordered = $derived(sortBlocks(file.blocks, file.sections));

	/** All: pinned first, then in section order. */
	const shown = $derived.by(() => {
		if (view === 'pinned') return ordered.filter((b) => b.pinned);
		if (view === 'unsorted') return ordered.filter((b) => b.sectionId === null);
		if (view) return ordered.filter((b) => b.sectionId === view);
		return [...ordered.filter((b) => b.pinned), ...ordered.filter((b) => !b.pinned)];
	});

	const results = $derived(query ? search(file, query) : undefined);
	const tasks = $derived(new Map(file.tasks.map((t) => [t.id, t])));
	const services = $derived(new Map(file.services.map((s) => [s.id, s])));
	const parts = $derived(new Map(file.parts.map((p) => [p.id, p])));
	const tools = $derived(new Map(file.tools.map((t) => [t.id, t])));

	const chips = $derived([
		{ value: '', label: 'All' },
		...(file.blocks.some((b) => b.pinned) ? [{ value: 'pinned', label: 'Pinned' }] : []),
		...sections.map((s) => ({ value: s.id, label: s.name })),
		...(hasUnsorted && sections.length ? [{ value: 'unsorted', label: 'No section' }] : [])
	]);

	const addHref = $derived(
		resolve('/v/[slug]/notebook/new', { slug: data.slug }) +
			(view && view !== 'pinned' && view !== 'unsorted' ? `?section=${view}` : '')
	);
	const blockHref = (id: string) => resolve('/v/[slug]/notebook/[id]', { slug: data.slug, id });
	const imageHref = (id: string) => resolve('/v/[slug]/images/[id]', { slug: data.slug, id });
	const documentHref = (id: string, page: number, block?: string) =>
		`${resolve('/v/[slug]/documents/[id]', { slug: data.slug, id })}?page=${page}${block ? `&block=${block}` : ''}`;
</script>

<svelte:head>
	<title>Notebook · {file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<main class="page">
	<h1 class="visually-hidden">Notebook</h1>
	<div class="head">
		<form method="GET" action={here} class="search" role="search">
			<label for="notebook-search" class="visually-hidden">
				Search the notebook, tasks and history
			</label>
			<svg
				width="18"
				height="18"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				aria-hidden="true"
			>
				<circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
			</svg>
			<input
				id="notebook-search"
				type="search"
				name="q"
				value={query}
				placeholder="Search everything"
				autocomplete="off"
				enterkeyhint="search"
				bind:this={searchField}
			/>
		</form>
		<Button href={addHref} variant="primary">+ Add block</Button>
	</div>

	{#if results}
		{@const count =
			results.blocks.length +
			results.taskIds.length +
			results.serviceIds.length +
			results.partIds.length +
			results.toolIds.length}
		<p class="muted small" aria-live="polite">
			{count === 0 ? 'Nothing found' : `${count} found`} for “{query}”.
			<a href={here}>Clear</a>
		</p>
		{#if results.blocks.length}
			<section class="results" aria-label="Notebook">
				<h2 class="label">Notebook</h2>
				<ul class="blocks">
					{#each results.blocks as b (b.id)}
						<li>
							<NotebookBlock
								units={data.units}
								{imageHref}
								{documentHref}
								documents={data.file.documents}
								block={b}
								blocks={file.blocks}
								sectionName={sectionName.get(b.sectionId ?? '')}
								href={blockHref(b.id)}
							/>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
		{#if results.taskIds.length}
			<section class="results" aria-label="Tasks">
				<h2 class="label">Tasks</h2>
				<ul class="rows">
					{#each results.taskIds as id (id)}
						{@const t = tasks.get(id)!}
						<li>
							<a class="row" href={resolve('/v/[slug]/tasks/[id]', { slug: data.slug, id })}>
								{t.name}
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
		{#if results.partIds.length}
			<section class="results" aria-label="Parts">
				<h2 class="label">Parts</h2>
				<ul class="rows">
					{#each results.partIds as id (id)}
						{@const p = parts.get(id)!}
						<li>
							<a class="row" href={resolve('/v/[slug]/parts/[id]', { slug: data.slug, id })}>
								<span>{p.name}</span>
								{#if p.partNumbers.length}
									<span class="muted small num">{p.partNumbers.join(' or ')}</span>
								{/if}
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
		{#if results.toolIds.length}
			<section class="results" aria-label="Tools">
				<h2 class="label">Tools</h2>
				<ul class="rows">
					{#each results.toolIds as id (id)}
						{@const t = tools.get(id)!}
						<li>
							<a class="row" href={resolve('/v/[slug]/tools/[id]', { slug: data.slug, id })}>
								<span>{t.name}</span>
								<span class="muted small">{t.owned ? 'In the garage' : 'On the wishlist'}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
		{#if results.serviceIds.length}
			<section class="results" aria-label="History">
				<h2 class="label">History</h2>
				<ul class="rows">
					{#each results.serviceIds as id (id)}
						{@const s = services.get(id)!}
						<li>
							<a class="row" href={resolve('/v/[slug]/log/[id]', { slug: data.slug, id })}>
								<span>{serviceTitle(s, file.tasks)}</span>
								<span class="muted small num">
									{formatDate(s.date)}{#if s.km !== undefined}
										· {formatDistance(s.km, data.units.distance)}{/if}
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{:else}
		{#if data.file.documents.length || chips.length > 1}
			<div class="chip-row">
				{#if data.file.documents.length}
					<nav class="manuals" aria-label="Manuals">
						{#each data.file.documents as d (d.id)}
							<a href={resolve('/v/[slug]/documents/[id]', { slug: data.slug, id: d.id })}>
								<span class="pdf" aria-hidden="true">PDF</span>
								<span class="doc-title">{d.title}</span>
							</a>
						{/each}
					</nav>
				{/if}
				{#if chips.length > 1}
					<nav class="chips" aria-label="Sections">
						{#each chips as c (c.value)}
							<a
								href="{here}{c.value ? `?view=${c.value}` : ''}"
								aria-current={view === c.value ? 'page' : undefined}
							>
								{c.label}
							</a>
						{/each}
					</nav>
				{/if}
			</div>
		{/if}

		{#if file.blocks.length === 0}
			<div class="empty">
				<h2>Nothing here yet</h2>
				<p class="muted">
					Keep what you look up often: torque values, tyre pressures, the steps of a job, notes for
					next time. Link blocks to tasks to see them right where you need them.
				</p>
			</div>
		{:else if shown.length === 0}
			<p class="muted">No blocks here.</p>
		{:else}
			<ul class="blocks">
				{#each shown as b (b.id)}
					<li>
						<NotebookBlock
							units={data.units}
							{imageHref}
							{documentHref}
							documents={data.file.documents}
							block={b}
							blocks={file.blocks}
							sectionName={view && view !== 'pinned'
								? undefined
								: sectionName.get(b.sectionId ?? '')}
							href={blockHref(b.id)}
						/>
					</li>
				{/each}
			</ul>
		{/if}

		<nav class="more" aria-label="Notebook tools">
			<a href={resolve('/v/[slug]/notebook/sections', { slug: data.slug })}>Sections</a>
			<a href={resolve('/v/[slug]/documents', { slug: data.slug })}>
				{data.file.documents.length ? 'Manuals' : '+ Upload a manual'}
			</a>
			<a href={resolve('/v/[slug]/notebook/import', { slug: data.slug })}>Import a pack</a>
		</nav>
	{/if}
</main>

<style>
	.chip-row {
		display: flex;
		gap: var(--space-2);
		overflow-x: auto;
		scrollbar-width: none;
		-webkit-overflow-scrolling: touch;
		margin: 0 calc(-1 * var(--space-4));
		padding: 0 var(--space-4);
	}

	.manuals,
	.chips {
		display: flex;
		flex: none;
		gap: var(--space-2);
	}

	.manuals a {
		display: inline-flex;
		flex: none;
		align-items: center;
		gap: var(--space-2);
		max-width: 16rem;
		min-height: var(--touch);
		padding: 0 var(--space-3);
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--surface);
		color: var(--text);
		font-size: var(--text-sm);
		text-decoration: none;
	}

	.pdf {
		font-size: var(--text-xs);
		font-weight: 700;
		color: var(--accent-text);
	}

	.doc-title {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-weight: 600;
	}

	.page {
		gap: var(--space-4);
	}

	.head {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.search {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: 0 var(--space-3);
		border-radius: var(--radius-md);
		border: 1.5px solid var(--line);
		background: var(--surface);
		color: var(--muted);
	}

	.search:focus-within {
		border-color: var(--accent);
	}

	.search input {
		flex: 1;
		min-width: 0;
		min-height: var(--touch);
		border: 0;
		background: transparent;
		color: var(--text);
		font: inherit;
		outline: none;
	}

	.chips a {
		flex: none;
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		padding: 0 var(--space-3);
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--text);
		font-size: var(--text-sm);
		font-weight: 500;
		text-decoration: none;
	}

	.chips a[aria-current='page'] {
		background: var(--accent);
		border-color: var(--accent);
		color: var(--on-accent);
		font-weight: 600;
	}

	.blocks {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.results {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.label {
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.row {
		display: flex;
		flex-direction: column;
		justify-content: center;
		min-height: 52px;
		padding: var(--space-2) var(--space-4);
		color: var(--text);
		text-decoration: none;
	}

	.more {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.more a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		padding: 0 var(--space-3);
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		color: var(--accent-text);
		font-size: var(--text-sm);
		font-weight: 600;
		text-decoration: none;
	}

	.empty {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-5) 0;
	}

	.empty h2 {
		font-size: var(--text-lg);
	}

	/* Desktop: the blocks as a grid of cards. */
	@media (min-width: 64rem) {
		.blocks {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(20rem, 1fr));
			align-items: start;
		}
	}
</style>
