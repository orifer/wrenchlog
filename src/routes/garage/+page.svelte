<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { AppFooter, Button, SectionLabel, VehicleIcon } from '#lib';
	import { formatKm, formatMonth } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const TYPE_NAMES = { motorcycle: 'Motorcycle', car: 'Car', other: 'Vehicle' } as const;
</script>

<svelte:head>
	<title>Garage · Wrenchlog</title>
</svelte:head>

<header class="top">
	<h1>Garage</h1>
	<a class="icon-button" href={resolve('/settings')} aria-label="App settings">
		<svg
			width="20"
			height="20"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			aria-hidden="true"
		>
			<circle cx="12" cy="12" r="3" />
			<path
				d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"
			/>
		</svg>
	</a>
</header>

<main class="page">
	{#each data.broken as b (b.slug)}
		<div class="broken" role="alert">
			<strong>The vehicle folder “{b.slug}” can't be read.</strong>
			<p class="small">{b.error}</p>
			<p class="small">It's left untouched. Restore the file from a backup, then reload.</p>
		</div>
	{/each}

	{#if data.active.length === 0 && data.archived.length === 0 && data.broken.length === 0}
		<p class="muted">No vehicles yet.</p>
	{/if}

	{#each data.active as v (v.slug)}
		<article class="vehicle">
			<a class="vehicle-link" href={resolve('/v/[slug]/(tabs)', { slug: v.slug })}>
				<div class="head">
					<VehicleIcon type={v.type} colour={v.colour} />
					<div class="title">
						<h2>{v.name}</h2>
						<p class="muted small">
							{[
								TYPE_NAMES[v.type],
								v.ownedSince && `since ${v.ownedSince.slice(0, 4)}`,
								v.laidUpUntil && `laid up until ${formatMonth(v.laidUpUntil)}`,
								v.taskCount === 0 && 'no tasks yet'
							]
								.filter(Boolean)
								.join('\u00a0· ')}
						</p>
					</div>
					{#if v.currentKm !== undefined}
						<div class="km num">
							{formatKm(v.currentKm, data.distance)}<span class="muted">{data.distance}</span>
						</div>
					{/if}
				</div>
				{#if v.counts.overdue || v.counts.soon || v.parts}
					<div class="chips">
						{#if v.counts.overdue}<span class="chip overdue">{v.counts.overdue} overdue</span>{/if}
						{#if v.counts.soon}<span class="chip soon">{v.counts.soon} due soon</span>{/if}
						{#if v.parts}<span class="chip {v.parts.level}">{v.parts.text}</span>{/if}
					</div>
				{/if}
				{#if v.next}
					<p class="next small">
						Next: <b>{v.next.name}</b> <span class="num">{v.next.line}</span>
					</p>
				{/if}
			</a>
			{#if v.taskCount === 0}
				<Button block href={resolve('/v/[slug]/(tabs)', { slug: v.slug })}>
					Set up its schedule
				</Button>
			{/if}
		</article>
	{/each}

	<a class="add" href={resolve('/garage/new')}>+ Add vehicle</a>

	{#if data.archived.length}
		<section class="stack" aria-labelledby="archived">
			<SectionLabel><span id="archived">Archived&nbsp;· {data.archived.length}</span></SectionLabel>
			{#each data.archived as v (v.slug)}
				<div class="archived">
					<div>
						<a class="archived-name" href={resolve('/v/[slug]/(tabs)', { slug: v.slug })}>
							{v.name}
						</a>
						<p class="muted small">Hidden from the start page&nbsp;· history kept</p>
					</div>
					<form method="POST" action="?/restore" use:enhance>
						<input type="hidden" name="slug" value={v.slug} />
						<Button type="submit" variant="quiet">Restore</Button>
					</form>
				</div>
			{/each}
		</section>
	{/if}
</main>

<AppFooter />

<style>
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		max-width: var(--content-max);
		margin: 0 auto;
		padding: var(--space-5) var(--space-4) var(--space-3);
	}

	.top h1 {
		font-size: var(--text-2xl);
	}

	.icon-button {
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		border-radius: var(--radius-sm);
		background: var(--surface);
		border: 1px solid var(--line);
		color: var(--text);
	}

	.page {
		gap: var(--space-3);
	}

	.vehicle {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-4);
		border-radius: var(--radius-lg);
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.vehicle-link {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		color: inherit;
		text-decoration: none;
	}

	.head {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.title {
		flex: 1;
		min-width: 0;
	}

	.title h2 {
		font-size: var(--text-xl);
		overflow-wrap: anywhere;
	}

	.km {
		text-align: right;
		font-weight: 700;
		line-height: 1.1;
	}

	.km span {
		display: block;
		font-size: var(--text-xs);
		font-weight: 500;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.chip {
		padding: 6px 10px;
		border-radius: var(--radius-sm);
		font-size: var(--text-xs);
		font-weight: 600;
	}

	.overdue {
		background: var(--overdue-bg);
		color: var(--overdue-ink);
	}

	.soon {
		background: var(--soon-bg);
		color: var(--soon-ink);
	}

	.add {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 56px;
		border-radius: var(--radius-lg);
		border: 1.5px dashed var(--line);
		color: var(--text);
		font-weight: 600;
		text-decoration: none;
	}

	.archived {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.archived-name {
		color: var(--text);
		font-weight: 500;
	}

	.broken {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		background: var(--overdue-bg);
		border: 1px solid var(--overdue-line);
		color: var(--overdue-ink);
	}
</style>
