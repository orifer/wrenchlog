<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, FormMessage, PageHeader, TextAreaField, TextField } from '#lib';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const c = $derived(data.counts);
	const action = $derived(resolve('/v/[slug]/pack/file', { slug: data.slug }));
	const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
</script>

<svelte:head>
	<title>Make a pack · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Make a pack" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })} />

<main class="page">
	<p class="muted small">
		A pack file with this vehicle's schedule, notebook, parts and tools, to share with other owners
		of the model. They import it from their notebook and choose what to take.
	</p>

	{#if data.tooLarge}
		<FormMessage
			error="With the pictures the pack is too large to import (95 MB at most). Make it without them."
		/>
	{/if}

	<section class="stack" aria-labelledby="in-title">
		<h2 id="in-title" class="label">Goes in</h2>
		<ul class="small list">
			<li>{plural(c.tasks, 'task')} with intervals and notes, in their groups</li>
			<li>{plural(c.blocks, 'notebook block')}, in their sections, without ticks or pins</li>
			<li>{plural(c.parts, 'part')} and {plural(c.tools, 'tool')}, with shop links</li>
			{#if c.documents}
				<li>
					Which {c.documents === 1 ? 'manual' : 'manuals'} the pages come from, not the PDF: each owner
					uploads their own copy
				</li>
			{/if}
		</ul>
		<h2 class="label">Stays here</h2>
		<p class="muted small">
			The history, odometer, costs, tyres and battery, when each task was last done, prices, the
			plate, the VIN, your notes on the vehicle, paused tasks, and which tools you have.
		</p>
	</section>

	<form method="GET" {action} class="stack" data-sveltekit-reload>
		<TextField
			label="Name"
			name="name"
			required
			maxlength={120}
			value={data.defaultName}
			hint="What other owners see, e.g. the make and model."
		/>
		<TextAreaField
			label="Description (optional)"
			name="description"
			maxlength={2000}
			hint="Which years or versions it fits, where the intervals come from."
		/>
		{#if c.pictures}
			<label class="check">
				<input type="checkbox" name="pictures" value="1" />
				<span>
					Pictures ({c.pictures})
					<span class="muted small hint">
						Only your own photos: crops of a manual belong to its publisher.
					</span>
				</span>
			</label>
		{/if}
		<Button type="submit" variant="primary" block>Download the pack</Button>
	</form>
</main>

<style>
	.list {
		margin: 0;
		padding-left: var(--space-5);
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.check {
		display: flex;
		gap: var(--space-3);
		align-items: flex-start;
		min-height: var(--touch);
	}

	.check input {
		width: 22px;
		height: 22px;
		margin: 2px 0 0;
		flex: none;
	}

	.hint {
		display: block;
	}
</style>
