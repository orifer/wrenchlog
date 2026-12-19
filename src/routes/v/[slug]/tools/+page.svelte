<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, PageHeader } from '#lib';
	import { shopName } from '#lib/domain/parts.js';
	import { toolLists } from '#lib/domain/tools.js';
	import type { Tool } from '#lib/schemas/vehicle.js';
	import { formatMoney } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const lists = $derived(toolLists(data.file));
	const taskName = $derived(new Map(data.file.tasks.map((t) => [t.id, t.name])));
	const money = (n: number) => formatMoney(n, data.currency);
	const href = (id: string) => resolve('/v/[slug]/tools/[id]', { slug: data.slug, id });

	/** "Chain – adjust and 2 more · shop.example" */
	function used(tool: Tool): string {
		const names = tool.taskIds.map((id) => taskName.get(id)).filter(Boolean);
		const tasks =
			names.length > 1
				? `${names[0]} and ${names.length - 1} more`
				: (names[0] ?? 'No task linked');
		const shops = tool.owned ? '' : [...new Set(tool.links.map(shopName))].join(', ');
		return [tasks, shops].filter(Boolean).join(' · ');
	}
</script>

<svelte:head>
	<title>Tools · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Tools" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })}>
	{#snippet action()}
		<Button variant="primary" href={resolve('/v/[slug]/tools/new', { slug: data.slug })}>
			+ Add tool
		</Button>
	{/snippet}
</PageHeader>

<main class="page">
	<p class="muted small">
		What you have and what you'd like to buy. Tools linked to a task show on it.
	</p>

	{#if lists.wishlist.length}
		<section aria-label="Wishlist">
			<h2 class="label">
				<span>Wishlist</span>
				{#if lists.toBuy > 0}<span class="num">{money(lists.toBuy)} to buy</span>{/if}
			</h2>
			<ul class="tools">
				{#each lists.wishlist as t (t.id)}
					<li class="wish">
						<a href={href(t.id)}>
							<span class="name">{t.name}</span>
							<span class="muted small">{used(t)}</span>
						</a>
						{#if t.price !== undefined}<span class="num price">{money(t.price)}</span>{/if}
						<form method="POST" action="?/got" use:enhance>
							<input type="hidden" name="id" value={t.id} />
							<button type="submit" class="got" aria-label="Got it: {t.name}">Got it</button>
						</form>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if lists.owned.length}
		<section aria-label="In the garage">
			<h2 class="label"><span>In the garage · {lists.owned.length}</span></h2>
			<ul class="tools">
				{#each lists.owned as t (t.id)}
					<li>
						<a href={href(t.id)}>
							<span class="name">{t.name}</span>
							<span class="muted small">{used(t)}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if !data.file.tools.length}
		<p class="muted">
			No tools yet. Add the ones you have and the ones you'd like, such as a stand or a torque
			wrench; link them to tasks to see them where you need them.
		</p>
	{/if}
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
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		margin: 0;
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.label .num {
		letter-spacing: 0;
		text-transform: none;
	}

	.tools {
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--line);
		border-radius: var(--radius-md);
		background: var(--surface);
	}

	.tools li {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.tools li + li {
		border-top: 1px solid var(--line);
	}

	.tools a {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
		min-height: 44px;
		padding: var(--space-3) var(--space-4);
		color: var(--text);
		text-decoration: none;
	}

	.wish a {
		padding-right: 0;
	}

	.name {
		font-weight: 500;
		overflow-wrap: anywhere;
	}

	.price {
		flex: none;
		font-weight: 600;
	}

	.wish form {
		flex: none;
		padding-right: var(--space-3);
	}

	.got {
		min-height: 40px;
		padding: 0 var(--space-3);
		border-radius: var(--radius-sm);
		border: 1px solid var(--accent);
		background: transparent;
		color: var(--accent-text);
		font-size: var(--text-sm);
		font-weight: 600;
	}
</style>
