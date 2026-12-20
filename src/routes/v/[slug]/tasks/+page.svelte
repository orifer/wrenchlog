<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, PageHeader } from '#lib';
	import { formatDistance, formatEveryMonths, formatMonths } from '#lib/format.js';
	import { statusLine } from '#lib/status.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Every group in its order, with tasks in their own order; ungrouped last.
	const sections = $derived.by(() => {
		const byId = new Map(data.overview.items.map((i) => [i.task.id, i]));
		const tasks = [...data.file.tasks].sort((a, b) => a.order - b.order);
		const groups = [...data.file.groups].sort((a, b) => a.order - b.order);
		const list = [...groups, null].map((group) => ({
			group,
			items: tasks.filter((t) => t.groupId === (group?.id ?? null)).map((t) => byId.get(t.id)!)
		}));
		return list.filter((s) => s.group !== null || s.items.length > 0);
	});

	function interval(km?: number, months?: number): string {
		const parts = [];
		if (km) parts.push(formatDistance(km, data.units.distance));
		if (months) parts.push(km ? formatMonths(months) : formatEveryMonths(months));
		return parts.length ? `Every ${parts.join(' or ')}` : 'No interval';
	}
</script>

<svelte:head>
	<title>Tasks · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Schedule & tasks" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })}>
	{#snippet action()}
		<Button variant="primary" href={resolve('/v/[slug]/tasks/new', { slug: data.slug })}>
			+ Add task
		</Button>
	{/snippet}
</PageHeader>

<main class="page">
	{#if data.file.tasks.length === 0}
		<p class="muted">
			No tasks yet. A task is a job that comes back: an interval in {data.units.distance}, in
			months, or both.
		</p>
	{/if}

	{#each sections as section (section.group?.id ?? 'none')}
		<section id="group-{section.group?.id ?? 'none'}" class="stack">
			<h2 class="section-title">{section.group?.name ?? 'Other'}</h2>
			{#if section.items.length}
				<ul class="rows">
					{#each section.items as item (item.task.id)}
						<li>
							<a
								class="row"
								class:paused={!item.task.active}
								href={resolve('/v/[slug]/tasks/[id]', { slug: data.slug, id: item.task.id })}
							>
								<span class="main">
									<span class="name">{item.task.name}</span>
									<span class="muted small">
										{interval(item.task.intervalKm, item.task.intervalMonths)}
									</span>
								</span>
								<span class="status small {item.schedule.status}">
									{statusLine(item.schedule, data.today, data.units.distance)}
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="muted small">
					No tasks in this group.
					<a href="{resolve('/v/[slug]/tasks/new', { slug: data.slug })}?group={section.group?.id}">
						Add one
					</a>
				</p>
			{/if}
		</section>
	{/each}

	<div class="actions">
		<Button variant="quiet" href={resolve('/v/[slug]/groups', { slug: data.slug })}>Groups</Button>
	</div>
</main>

<style>
	.section-title {
		font-size: var(--text-md);
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	section {
		gap: var(--space-2);
		scroll-margin-top: var(--space-4);
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		min-height: 56px;
		padding: var(--space-2) var(--space-4);
		color: var(--text);
		text-decoration: none;
	}

	.main {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.name {
		font-weight: 500;
	}

	.paused .name {
		color: var(--muted);
	}

	.status {
		flex: none;
		max-width: 45%;
		text-align: right;
		color: var(--muted);
		font-weight: 600;
	}

	.status.overdue {
		color: var(--overdue-ink);
	}

	.status.soon {
		color: var(--soon-ink);
	}
</style>
