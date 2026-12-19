<script lang="ts">
	import { resolve } from '$app/paths';
	import { BatteryForm, PageHeader } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Fit a battery · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Fit a battery" back={resolve('/v/[slug]/tyres', { slug: data.slug })} />

<main class="page">
	{#key form}
		<BatteryForm
			values={form?.values ?? { fittedDate: data.today }}
			errors={form?.errors}
			today={data.today}
		/>
	{/key}
</main>
