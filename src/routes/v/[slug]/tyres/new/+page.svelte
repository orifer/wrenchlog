<script lang="ts">
	import { resolve } from '$app/paths';
	import { PageHeader, TyreForm } from '#lib';
	import { tyrePositions } from '#lib/domain/components.js';
	import { distanceInput } from '#lib/units.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const values = $derived(
		form?.values ?? {
			...data.values,
			fittedKm: distanceInput(data.overview.currentKm, data.units.distance)
		}
	);
</script>

<svelte:head>
	<title>Fit a tyre · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Fit a tyre" back={resolve('/v/[slug]/tyres', { slug: data.slug })} />

<main class="page">
	{#key form}
		<TyreForm
			{values}
			errors={form?.errors}
			distance={data.units.distance}
			today={data.today}
			positions={tyrePositions(data.file.vehicle.type)}
		/>
	{/key}
	<p class="muted small">
		A tyre already in that position, with no date it came off, is marked as taken off on the day the
		new one was fitted.
	</p>
</main>
