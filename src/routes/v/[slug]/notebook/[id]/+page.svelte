<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, Icon, NotebookBlock, PageHeader } from '#lib';
	import { blockTitle, referencedIds, sortBlocks } from '#lib/domain/notebook.js';
	import { formatDate } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const block = $derived(data.block);
	const file = $derived(data.file);
	const section = $derived(file.sections.find((s) => s.id === block.sectionId));
	const tasks = $derived(file.tasks.filter((t) => block.taskIds.includes(t.id)));
	/** Steps blocks that show this value. */
	const usedIn = $derived(
		block.type === 'value' ? file.blocks.filter((b) => referencedIds(b).includes(block.id)) : []
	);
	const siblings = $derived(
		file.blocks.filter((b) => b.sectionId === block.sectionId).sort((a, b) => a.order - b.order)
	);
	const position = $derived(siblings.findIndex((b) => b.id === block.id));

	let menu: HTMLDetailsElement | undefined = $state();
	/** The ⋯ menu closes once a move is sent, so the block's new place shows. */
	const closeMenuSoon = () => setTimeout(() => menu?.removeAttribute('open'));
	// On a desktop the whole notebook is listed beside the block, by section.
	const listed = $derived.by(() => {
		const names = new Map(file.sections.map((s) => [s.id, s.name]));
		const groups: { key: string; name: string; blocks: typeof file.blocks }[] = [];
		for (const b of sortBlocks(file.blocks, file.sections)) {
			const key = b.sectionId ?? '';
			if (groups.at(-1)?.key !== key)
				groups.push({ key, name: names.get(key) ?? 'No section', blocks: [] });
			groups.at(-1)?.blocks.push(b);
		}
		return groups;
	});
	const blockHref = (id: string) => resolve('/v/[slug]/notebook/[id]', { slug: data.slug, id });
	const keep =
		() =>
		async ({
			update
		}: {
			update: (o?: { reset?: boolean; invalidateAll?: boolean }) => Promise<void>;
		}) =>
			update({ reset: false });
	const imageHref = (id: string) => resolve('/v/[slug]/images/[id]', { slug: data.slug, id });
	const documentHref = (id: string, page: number, block?: string) =>
		`${resolve('/v/[slug]/documents/[id]', { slug: data.slug, id })}?page=${page}${block ? `&block=${block}` : ''}`;
</script>

<svelte:head>
	<title>{blockTitle(block)} · {file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<div class="split">
	<nav class="block-list" aria-label="All blocks">
		{#each listed as g (g.key)}
			<h2 class="label">{g.name}</h2>
			<ul>
				{#each g.blocks as b (b.id)}
					<li>
						<a href={blockHref(b.id)} aria-current={b.id === block.id ? 'page' : undefined}>
							{blockTitle(b)}
						</a>
					</li>
				{/each}
			</ul>
		{/each}
	</nav>

	<div class="detail">
		<PageHeader back={resolve('/v/[slug]/(tabs)/notebook', { slug: data.slug })}>
			{#snippet action()}
				<!-- The block's own actions (U17): pin as a toggle, Edit, and the rarer ones
				     under ⋯ so Delete is not one tap away. -->
				<div class="actions">
					<form method="POST" action="?/pin" use:enhance={keep}>
						<button
							type="submit"
							class="icon-button"
							aria-pressed={block.pinned}
							aria-label="Pinned to the top"
							title={block.pinned ? 'Unpin' : 'Pin to the top of the notebook'}
						>
							<Icon name="pin" filled={block.pinned} />
						</button>
					</form>
					<Button
						variant="quiet"
						href={resolve('/v/[slug]/notebook/[id]/edit', { slug: data.slug, id: block.id })}
					>
						Edit
					</Button>
					<details class="menu" bind:this={menu}>
						<summary class="icon-button" aria-label="More actions"><Icon name="more" /></summary>
						<div class="menu-list">
							{#if siblings.length > 1}
								<form method="POST" action="?/move" use:enhance={keep}>
									<button
										type="submit"
										name="direction"
										value="up"
										disabled={position === 0}
										onclick={closeMenuSoon}
									>
										Move up
									</button>
									<button
										type="submit"
										name="direction"
										value="down"
										disabled={position === siblings.length - 1}
										onclick={closeMenuSoon}
									>
										Move down
									</button>
								</form>
								<hr />
							{/if}
							<form
								method="POST"
								action="?/delete"
								data-saved="Deleted"
								use:enhance={({ cancel }) => {
									const extra = usedIn.length
										? ` ${usedIn.length === 1 ? 'One procedure shows' : `${usedIn.length} procedures show`} this value; its current value will be written into them.`
										: '';
									if (!confirm(`Delete “${blockTitle(block)}”?${extra}`)) cancel();
								}}
							>
								<button type="submit" class="danger">Delete block</button>
							</form>
						</div>
					</details>
				</div>
			{/snippet}
		</PageHeader>

		<main class="page">
			<NotebookBlock
				units={data.units}
				{imageHref}
				{documentHref}
				documents={data.file.documents}
				{block}
				blocks={file.blocks}
				sectionName={section?.name ?? 'No section'}
				mode="full"
				valueHref={blockHref}
			/>

			{#if block.type === 'steps'}
				<Button
					variant="primary"
					block
					href={`${resolve('/v/[slug]/notebook/[id]/garage', { slug: data.slug, id: block.id })}?step=1`}
				>
					Garage mode: one step at a time
				</Button>
			{/if}

			{#if block.type === 'checklist'}
				<ul class="rows checklist">
					{#each block.items as item, i (i)}
						<li>
							<form method="POST" action="?/check" use:enhance={keep}>
								<input type="hidden" name="index" value={i} />
								<button class="item" role="checkbox" aria-checked={item.done}>
									<span class="box" aria-hidden="true">{item.done ? '✓' : ''}</span>
									<span class:done={item.done}>{item.text}</span>
								</button>
							</form>
						</li>
					{/each}
				</ul>
				{#if block.items.some((i) => i.done)}
					<form method="POST" action="?/uncheck" use:enhance={keep}>
						<Button type="submit" variant="quiet">Untick all</Button>
					</form>
				{/if}
			{/if}

			{#if tasks.length}
				<section class="part" aria-label="Linked tasks">
					<h2 class="label">Linked tasks</h2>
					<ul class="rows">
						{#each tasks as t (t.id)}
							<li>
								<a
									class="row"
									href={resolve('/v/[slug]/tasks/[id]', { slug: data.slug, id: t.id })}
								>
									{t.name}
								</a>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if usedIn.length}
				<section class="part" aria-label="Used in">
					<h2 class="label">Used in</h2>
					<ul class="rows">
						{#each usedIn as b (b.id)}
							<li><a class="row" href={blockHref(b.id)}>{blockTitle(b)}</a></li>
						{/each}
					</ul>
				</section>
			{/if}

			<p class="muted small">
				Added {formatDate(
					block.createdAt.slice(0, 10)
				)}{#if block.updatedAt.slice(0, 10) !== block.createdAt.slice(0, 10)}
					· changed {formatDate(block.updatedAt.slice(0, 10))}{/if}
			</p>
		</main>
	</div>
</div>

<style>
	.page {
		gap: var(--space-5);
	}

	/* The list of blocks is for a desktop only. */
	.block-list {
		display: none;
	}

	@media (min-width: 64rem) {
		.split {
			display: grid;
			grid-template-columns: 18rem minmax(0, 1fr);
			align-items: start;
		}

		.block-list {
			display: block;
		}
	}

	.detail {
		min-width: 0;
	}

	.split .block-list {
		position: sticky;
		top: 0;
		max-height: 100dvh;
		overflow-y: auto;
		padding: var(--space-5) var(--space-3) var(--space-8);
		border-right: 1px solid var(--line);
		background: var(--nav);
		min-height: 100dvh;
	}

	.block-list ul {
		margin: 0 0 var(--space-5);
		padding: 0;
		list-style: none;
	}

	.block-list .label {
		padding: 0 var(--space-3);
	}

	.block-list a {
		display: flex;
		align-items: center;
		min-height: 40px;
		padding: var(--space-1) var(--space-3);
		border-radius: var(--radius-sm);
		color: var(--text);
		font-size: var(--text-sm);
		text-decoration: none;
	}

	.block-list a:hover {
		background: var(--line);
	}

	.block-list a[aria-current='page'] {
		background: var(--surface);
		color: var(--accent-text);
		font-weight: 600;
		box-shadow: inset 3px 0 0 var(--accent);
	}

	.label {
		margin-bottom: var(--space-2);
	}
	.row {
		display: flex;
		align-items: center;
		min-height: 52px;
		padding: var(--space-2) var(--space-4);
		color: var(--text);
		text-decoration: none;
	}

	.item {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		width: 100%;
		min-height: 52px;
		padding: var(--space-2) var(--space-4);
		border: 0;
		background: transparent;
		color: var(--text);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.box {
		display: grid;
		place-items: center;
		flex: none;
		width: 24px;
		height: 24px;
		border-radius: var(--radius-xs);
		border: 2px solid var(--field-line);
		font-weight: 700;
		color: var(--on-accent);
	}

	[aria-checked='true'] .box {
		background: var(--accent);
		border-color: var(--accent);
	}

	.done {
		color: var(--muted);
		text-decoration: line-through;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.icon-button {
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		border-radius: var(--radius-md);
		border: 1.5px solid var(--line);
		background: transparent;
		color: var(--text);
		cursor: pointer;
		list-style: none;
	}

	.icon-button::-webkit-details-marker {
		display: none;
	}

	.icon-button:active,
	.menu[open] > .icon-button {
		background: var(--press);
	}

	.icon-button[aria-pressed='true'] {
		background: var(--line);
		border-color: var(--muted);
	}

	.menu {
		position: relative;
	}

	.menu-list {
		position: absolute;
		right: 0;
		top: calc(100% + var(--space-1));
		z-index: 4;
		min-width: 12rem;
		padding: var(--space-1);
		border-radius: var(--radius-md);
		border: 1px solid var(--line);
		background: var(--surface);
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
	}

	.menu-list button {
		display: flex;
		align-items: center;
		width: 100%;
		min-height: var(--touch);
		padding: 0 var(--space-3);
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		color: var(--text);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.menu-list button:active:not(:disabled) {
		background: var(--press);
	}

	.menu-list button:disabled {
		color: var(--muted);
		cursor: not-allowed;
	}

	.menu-list .danger {
		color: var(--overdue-ink);
	}

	.menu-list hr {
		margin: var(--space-1) 0;
		border: 0;
		border-top: 1px solid var(--line);
	}
</style>
