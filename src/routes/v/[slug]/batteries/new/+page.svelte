<script lang="ts">
	import { resolve } from '$app/paths';
	import { BatteryForm, PageHeader } from '#lib';
	import { batteryLists } from '#lib/domain/components.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** A new battery is most often the same type as the one it replaces. */
	const kind = $derived(batteryLists(data.file).fitted[0]?.kind ?? 'lead-12');
</script>

<svelte:head>
	<title>Fit a battery · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Fit a battery" back={resolve('/v/[slug]/tyres', { slug: data.slug })} />

<main class="page">
	{#key form}
		<BatteryForm
			values={form?.values ?? { kind, fittedDate: data.today }}
			errors={form?.errors}
			today={data.today}
		/>
	{/key}
</main>
