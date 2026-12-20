<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, KmCheck, PageHeader, TextField } from '#lib';
	import { formatDistance } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const current = $derived(data.overview.currentKm);
	const title = $derived(data.units.distance === 'mi' ? 'Update miles' : 'Update km');
</script>

<svelte:head>
	<title>{title} · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader {title} back={resolve('/v/[slug]/(tabs)', { slug: data.slug })} />

<main class="page">
	<form method="POST" class="stack" data-saved="Km updated" use:enhance>
		<TextField
			label="Odometer"
			name="km"
			inputmode="numeric"
			unit={data.units.distance}
			required
			autofocus
			autocomplete="off"
			hint={current !== undefined
				? `Last known: ${formatDistance(current, data.units.distance)}`
				: undefined}
			value={form?.values?.km ?? ''}
			error={form?.errors?.km}
		/>
		<KmCheck
			entry={form?.kmEntry}
			confirm={form?.confirmKm}
			value={form?.values?.km ?? ''}
			unit={data.units.distance}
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
