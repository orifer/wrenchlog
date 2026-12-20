<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, JobCard, PageHeader } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Edit service · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Edit service" back={resolve('/v/[slug]/(tabs)/history', { slug: data.slug })} />

<main class="page">
	{#key form}
		<JobCard
			slug={data.slug}
			attachments={data.attachments}
			removing={form?.removing}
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
			action="?/save"
		/>
	{/key}

	<form
		method="POST"
		action="?/delete"
		use:enhance={({ cancel }) => {
			if (
				!confirm(
					'Delete this service record? The tasks it covered go back to their earlier dates.' +
						(data.attachments.length ? ' Its receipts and photos are deleted too.' : '')
				)
			)
				cancel();
		}}
	>
		<Button type="submit" variant="danger" block>Delete this record</Button>
	</form>
</main>
