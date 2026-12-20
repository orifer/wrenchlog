<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, TaskForm } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const deleteMessage = $derived(
		data.records
			? `Delete “${data.task.name}”? The ${data.records} service record${data.records === 1 ? '' : 's'} that include it are kept, with its name in their title.`
			: `Delete “${data.task.name}”?`
	);
</script>

<svelte:head>
	<title>Edit task · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader
	title="Edit task"
	back={resolve('/v/[slug]/tasks/[id]', { slug: data.slug, id: data.task.id })}
/>

<main class="page">
	{#key form}
		<form method="POST" action="?/save" class="stack" data-saved="Saved" use:enhance>
			<TaskForm
				distance={data.units.distance}
				groups={data.file.groups}
				values={form?.values ?? data.values}
				errors={form?.errors}
				today={data.today}
				edit
			/>
			<Button type="submit" variant="primary" block>Save</Button>
		</form>
	{/key}

	<form
		method="POST"
		action="?/delete"
		data-saved="Deleted"
		use:enhance={({ cancel }) => {
			if (!confirm(deleteMessage)) cancel();
		}}
	>
		<Button type="submit" variant="danger" block>Delete task</Button>
	</form>
	<p class="muted small">To stop tracking a task but keep it, untick Active instead.</p>
</main>
