<script lang="ts">
	import { resolve } from '$app/paths';
	import { JobCard, PageHeader } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Log service · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader
	title="Job card"
	back={resolve('/v/[slug]/(tabs)', { slug: data.slug })}
	backLabel="Close without saving"
/>

<main class="page">
	{#key form}
		<JobCard
			slug={data.slug}
			distance={data.units.distance}
			items={data.overview.items}
			groups={data.file.groups}
			values={form?.values ?? data.values}
			ticked={form?.ticked ?? data.ticked}
			errors={form?.errors}
			kmEntry={form?.kmEntry}
			confirmKm={form?.confirmKm}
			today={data.today}
			currency={data.currency}
			parts={data.file.parts}
			tools={data.file.tools}
			savedLabel="Service logged"
		/>
	{/key}
</main>
