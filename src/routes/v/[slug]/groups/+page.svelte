<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, FormMessage, PageHeader, TextField } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const groups = $derived([...data.file.groups].sort((a, b) => a.order - b.order));
	const counts = $derived(
		new Map(groups.map((g) => [g.id, data.file.tasks.filter((t) => t.groupId === g.id).length]))
	);
	const keep =
		() =>
		async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) =>
			update({ reset: false });
</script>

<svelte:head>
	<title>Groups · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Groups" back={resolve('/v/[slug]/tasks', { slug: data.slug })} />

<main class="page">
	<p class="muted small">
		Groups sort the task list and make the tiles of the systems view, e.g. Engine, Brakes, Tyres.
	</p>

	{#if groups.length}
		<ul class="rows">
			{#each groups as g, i (g.id)}
				<li class="group">
					<form method="POST" action="?/rename" class="rename" use:enhance={keep}>
						<input type="hidden" name="id" value={g.id} />
						<TextField
							label="Name&nbsp;· {counts.get(g.id)} task{counts.get(g.id) === 1 ? '' : 's'}"
							name="name"
							maxlength={80}
							value={g.name}
							error={form?.section === g.id ? form?.error : undefined}
						/>
						<Button type="submit" variant="quiet">Rename</Button>
					</form>
					<div class="tools">
						<form method="POST" action="?/move" use:enhance={keep}>
							<input type="hidden" name="id" value={g.id} />
							<button
								class="tool"
								name="direction"
								value="up"
								disabled={i === 0}
								aria-label="Move {g.name} up"
							>
								↑
							</button>
							<button
								class="tool"
								name="direction"
								value="down"
								disabled={i === groups.length - 1}
								aria-label="Move {g.name} down"
							>
								↓
							</button>
						</form>
						<form
							method="POST"
							action="?/delete"
							use:enhance={({ cancel }) => {
								if (!confirm(`Delete the group “${g.name}”? Its tasks are kept, under Other.`))
									cancel();
								return keep();
							}}
						>
							<input type="hidden" name="id" value={g.id} />
							<button class="tool danger" aria-label="Delete {g.name}">✕</button>
						</form>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="muted">No groups yet.</p>
	{/if}

	<form method="POST" action="?/add" class="add" use:enhance>
		<TextField
			label="New group"
			name="name"
			maxlength={80}
			error={form?.section === 'add' ? form?.error : undefined}
		/>
		<Button type="submit">Add</Button>
	</form>
	<FormMessage success={form?.section === 'add' ? form?.success : undefined} />
</main>

<style>
	.group {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
	}

	.rename,
	.add {
		display: flex;
		align-items: flex-end;
		gap: var(--space-2);
		flex: 1 1 16rem;
		min-width: 0;
	}

	.rename :global(.field),
	.add :global(.field) {
		flex: 1;
		min-width: 0;
	}

	.tools {
		display: flex;
		gap: var(--space-1);
	}

	.tools form {
		display: flex;
		gap: var(--space-1);
	}

	.tool {
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		background: var(--surface);
		cursor: pointer;
	}

	.tool:disabled {
		opacity: 0.4;
		cursor: default;
	}

	.tool.danger {
		color: var(--overdue-ink);
	}
</style>
