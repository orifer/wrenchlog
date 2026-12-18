<script lang="ts">
	import { resolve } from '$app/paths';
	import { CostForm, PageHeader } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>New cost · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="New cost" back={resolve('/v/[slug]/costs', { slug: data.slug })} />

<main class="page">
	{#key form}
		<CostForm
			categories={data.categories}
			values={form?.values ?? { date: data.today }}
			errors={form?.errors}
			currency={data.currency}
		/>
	{/key}
</main>
