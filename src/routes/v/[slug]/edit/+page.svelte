<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, VehicleForm } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Edit vehicle · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Vehicle details" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })} />

<main class="page">
	<form method="POST" class="stack" data-saved="Saved" use:enhance>
		<VehicleForm
			distance={data.units.distance}
			mode="edit"
			values={form?.values ?? data.values}
			errors={form?.errors}
		/>
		<Button type="submit" variant="primary" block>Save</Button>
	</form>
	<p class="muted small">
		The folder name in the data folder stays the same when you rename the vehicle.
	</p>
</main>
