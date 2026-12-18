<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { PageHeader } from '#lib';
	import { BLOCK_KINDS } from '#lib/domain/notebook.js';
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
</script>

<svelte:head>
	<title>Add a block · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Add a block" back={resolve('/v/[slug]/(tabs)/notebook', { slug: data.slug })} />

<main class="page">
	{#if section || task}
		<p class="muted small">
			{#if section}To <strong>{section.name}</strong>{/if}{#if section && task},
			{/if}{#if task}linked to <strong>{task.name}</strong>{/if}
		</p>
	{/if}
	<ul class="kinds">
		{#each kinds as k (k.type)}
			<li>
				{#if k.type === 'manualPage' && noDocuments}
					<a href={resolve('/v/[slug]/documents', { slug: data.slug })}>
						<span class="glyph num" aria-hidden="true">{k.glyph}</span>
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
						<span class="glyph num" aria-hidden="true">{k.glyph}</span>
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

	.kinds a:hover {
		border-color: var(--accent);
	}

	.glyph {
		font-weight: 700;
		font-size: var(--text-md);
		color: var(--accent-text);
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
