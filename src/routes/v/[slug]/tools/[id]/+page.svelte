<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, ToolForm } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Edit tool · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Edit tool" back={resolve('/v/[slug]/tools', { slug: data.slug })} />

<main class="page">
	{#key form}
		<ToolForm
			tasks={data.file.tasks}
			groups={data.file.groups}
			values={form?.values ?? data.values}
			taskIds={form?.taskIds ?? data.taskIds}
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
			if (!confirm('Delete this tool? It goes from every task it was on.')) cancel();
		}}
	>
		<Button type="submit" variant="danger" block>Delete this tool</Button>
	</form>
</main>
