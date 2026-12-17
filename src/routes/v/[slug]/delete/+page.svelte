<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, TextField } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Delete vehicle · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Delete vehicle" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })} />

<main class="page">
	<p>
		This deletes <strong>{data.file.vehicle.name}</strong> with its
		{data.file.tasks.length} tasks, {data.file.services.length} service records and
		{data.file.odometer.length} odometer readings. It can't be undone, except from a backup.
	</p>
	<p class="muted small">Sold it? Archiving keeps the history out of the way instead.</p>
	<form method="POST" class="stack" use:enhance>
		<TextField
			label="Type “{data.file.vehicle.name}” to confirm"
			name="confirm"
			autocomplete="off"
			error={form?.error}
		/>
		<Button type="submit" variant="danger" block>Delete for good</Button>
	</form>
</main>
