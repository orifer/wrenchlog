<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { BlockForm, Button, PageHeader } from '#lib';
	import { kindName } from '#lib/domain/notebook.js';
	import { pageLabel } from '#lib/domain/page-labels.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	/** From the viewer: that document and page, shown as printed. */
	const startDocument = $derived(data.file.documents.find((d) => d.id === data.document));
	const values = $derived(
		form?.values ?? {
			section: data.section,
			document: data.document,
			page:
				startDocument && Number(data.page) >= 1
					? pageLabel(Number(data.page), startDocument.pageLabels)
					: ''
		}
	);
	const taskIds = $derived(form?.taskIds ?? (data.task ? [data.task] : []));
</script>

<svelte:head>
	<title>Add {kindName(data.type).toLowerCase()} · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader
	title="Add {kindName(data.type).toLowerCase()}"
	back={resolve('/v/[slug]/notebook/new', { slug: data.slug })}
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
			/>
			<div class="actions">
				<Button type="submit" variant="primary">Save</Button>
			</div>
		</form>
	{/key}
</main>
