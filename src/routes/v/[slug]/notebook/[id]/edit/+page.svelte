<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { BlockForm, Button, PageHeader } from '#lib';
	import { kindName } from '#lib/domain/notebook.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const values = $derived(form?.values ?? data.values);
	const taskIds = $derived(form?.taskIds ?? data.block.taskIds);
</script>

<svelte:head>
	<title>Edit {kindName(data.type).toLowerCase()} · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader
	title="Edit {kindName(data.type).toLowerCase()}"
	back={resolve('/v/[slug]/notebook/[id]', { slug: data.slug, id: data.block.id })}
/>

<main class="page">
	{#key form}
		<form method="POST" class="stack" enctype="multipart/form-data" use:enhance>
			<BlockForm
				type={data.type}
				sections={data.file.sections}
				blocks={data.file.blocks}
				tasks={data.file.tasks}
				groups={data.file.groups}
				documents={data.file.documents}
				{values}
				errors={form?.errors}
				{taskIds}
				self={data.block.id}
				currentImage={data.block.type === 'image'
					? resolve('/v/[slug]/images/[id]', { slug: data.slug, id: data.block.imageId })
					: undefined}
			/>
			<div class="actions">
				<Button type="submit" variant="primary">Save</Button>
			</div>
		</form>
	{/key}
</main>
