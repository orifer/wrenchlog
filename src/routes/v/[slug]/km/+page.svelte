<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, TextField } from '#lib';
	import { formatKm } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const current = $derived(data.overview.currentKm);
</script>

<svelte:head>
	<title>Update km · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Update km" back={resolve('/v/[slug]/(tabs)', { slug: data.slug })} />

<main class="page">
	<form method="POST" class="stack" use:enhance>
		<TextField
			label="Odometer"
			name="km"
			inputmode="numeric"
			unit="km"
			required
			autofocus
			autocomplete="off"
			hint={current !== undefined ? `Last known: ${formatKm(current)} km` : undefined}
			value={form?.values?.km ?? ''}
			error={form?.errors?.km}
		/>
		<TextField
			label="Date"
			name="date"
			type="date"
			required
			max={data.today}
			value={form?.values?.date ?? data.today}
			error={form?.errors?.date}
		/>
		<Button type="submit" variant="primary" block>Save</Button>
	</form>
	<p class="muted small">
		Readings keep the dates right: the app works out how far you ride per day from them.
	</p>
</main>
