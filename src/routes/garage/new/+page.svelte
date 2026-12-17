<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, VehicleForm } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Add vehicle · Wrenchlog</title>
</svelte:head>

<PageHeader title="Add vehicle" back={data.first ? undefined : resolve('/garage')} />

<main class="page">
	{#if data.first}
		<p class="muted">
			Welcome. Start with the vehicle you want to look after; you can add more later.
		</p>
	{/if}
	<form method="POST" class="stack" use:enhance>
		<VehicleForm mode="new" values={form?.values} errors={form?.errors} />
		<Button type="submit" variant="primary" block>Add vehicle</Button>
	</form>
</main>
