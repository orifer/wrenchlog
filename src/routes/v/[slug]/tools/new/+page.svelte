<script lang="ts">
	import { resolve } from '$app/paths';
	import { PageHeader, ToolForm } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const back = $derived(
		data.task
			? resolve('/v/[slug]/tasks/[id]', { slug: data.slug, id: data.task })
			: resolve('/v/[slug]/tools', { slug: data.slug })
	);
</script>

<svelte:head>
	<title>New tool · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="New tool" {back} />

<main class="page">
	{#key form}
		<ToolForm
			tasks={data.file.tasks}
			groups={data.file.groups}
			values={form?.values}
			taskIds={form?.taskIds ?? (data.task ? [data.task] : [])}
			errors={form?.errors}
			currency={data.currency}
		/>
	{/key}
</main>
