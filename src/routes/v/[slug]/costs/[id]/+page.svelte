<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, CostForm, PageHeader } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Edit cost · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Edit cost" back={resolve('/v/[slug]/costs', { slug: data.slug })} />

<main class="page">
	{#key form}
		<CostForm
			categories={data.categories}
			values={form?.values ?? data.values}
			errors={form?.errors}
			currency={data.currency}
			action="?/save"
		/>
	{/key}

	<form
		method="POST"
		action="?/delete"
		data-saved="Deleted"
		use:enhance={({ cancel }) => {
			if (!confirm('Delete this cost? It goes from every year it counted in.')) cancel();
		}}
	>
		<Button type="submit" variant="danger" block>Delete this cost</Button>
	</form>
</main>
