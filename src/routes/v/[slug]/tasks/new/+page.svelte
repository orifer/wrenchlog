<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, FormMessage, PageHeader, TaskForm } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const values = $derived(
		form && 'values' in form ? form.values : { group: form?.group ?? data.group }
	);
	const errors = $derived(form && 'errors' in form ? form.errors : undefined);
</script>

<svelte:head>
	<title>Add task · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Add task" back={resolve('/v/[slug]/tasks', { slug: data.slug })} />

<main class="page">
	{#if form && 'added' in form}
		<FormMessage success="Added “{form.added}”. Add the next one, or go back to the list." />
	{/if}
	{#key form}
		<form method="POST" class="stack" use:enhance>
			<TaskForm
				distance={data.units.distance}
				groups={data.file.groups}
				{values}
				{errors}
				today={data.today}
			/>
			<div class="actions">
				<Button type="submit" variant="primary" name="next" value="list">Save</Button>
				<Button type="submit" name="next" value="another">Save and add another</Button>
			</div>
		</form>
	{/key}
</main>
