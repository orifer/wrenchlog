<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, PageHeader } from '#lib';
	import { partsByGroup, shopName } from '#lib/domain/parts.js';
	import type { Part } from '#lib/schemas/vehicle.js';
	import { formatMoney } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const groups = $derived(partsByGroup(data.file));
	const taskName = $derived(new Map(data.file.tasks.map((t) => [t.id, t.name])));

	/** "Engine oil – renew and 1 more · shop.example" */
	function used(part: Part): string {
		const names = part.taskIds.map((id) => taskName.get(id)).filter(Boolean);
		const tasks = names.length
			? names.length > 1
				? `${names[0]} and ${names.length - 1} more`
				: names[0]
			: '';
		const shops = [...new Set(part.links.map(shopName))].join(', ');
		return [tasks, shops].filter(Boolean).join(' · ');
	}
</script>

<svelte:head>
	<title>Parts · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Parts" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })}>
	{#snippet action()}
		<Button variant="primary" href={resolve('/v/[slug]/parts/new', { slug: data.slug })}>
			+ Add part
		</Button>
	{/snippet}
</PageHeader>

<main class="page">
	<p class="muted small">
		What each job needs, with the part numbers and where to buy. Linked parts show on their task.
	</p>

	{#each groups as g (g.id ?? g.name)}
		<section>
			<h2 class="label">{g.name}</h2>
			<ul class="parts">
				{#each g.parts as p (p.id)}
					<li>
						<a href={resolve('/v/[slug]/parts/[id]', { slug: data.slug, id: p.id })}>
							<span class="what">
								<span class="name">
									{p.name}{#if p.quantity}<span class="muted">{` · ${p.quantity}`}</span>{/if}
								</span>
								{#if p.partNumbers.length}
									<span class="numbers num">{p.partNumbers.join(' or ')}</span>
								{/if}
								{#if used(p)}<span class="muted small">{used(p)}</span>{/if}
							</span>
							{#if p.price !== undefined}
								<span class="num price">{formatMoney(p.price, data.currency)}</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<p class="muted">
			No parts yet. Add the oil, filters and pads you buy, with their part numbers and where you get
			them; each task then shows what it needs.
		</p>
	{/each}
</main>

<style>
	.page {
		gap: var(--space-5);
	}

	section {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.label {
		margin: 0;
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.parts {
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--line);
		border-radius: var(--radius-md);
		background: var(--surface);
	}

	.parts li + li {
		border-top: 1px solid var(--line);
	}

	.parts a {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		min-height: 44px;
		color: var(--text);
		text-decoration: none;
	}

	.what {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}

	.name {
		font-weight: 500;
		overflow-wrap: anywhere;
	}

	.numbers {
		font-size: var(--text-sm);
		overflow-wrap: anywhere;
	}

	.price {
		flex: none;
		font-weight: 600;
	}
</style>
