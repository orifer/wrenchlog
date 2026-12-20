<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, TyreForm } from '#lib';
	import { tyrePositions } from '#lib/domain/components.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Edit tyre · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Edit tyre" back={resolve('/v/[slug]/tyres', { slug: data.slug })} />

<main class="page">
	{#key form}
		<TyreForm
			values={form?.values ?? data.values}
			errors={form?.errors}
			distance={data.units.distance}
			today={data.today}
			positions={tyrePositions(data.file.vehicle.type)}
			editing
			action="?/save"
		/>
	{/key}

	<form
		method="POST"
		action="?/delete"
		use:enhance={({ cancel }) => {
			if (!confirm('Delete this tyre? To keep it as history, fill in when it came off instead.'))
				cancel();
		}}
	>
		<Button type="submit" variant="danger" block>Delete this tyre</Button>
	</form>
</main>
