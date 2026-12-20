<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { BlockForm, Button, PageHeader } from '#lib';
	import { kindName } from '#lib/domain/notebook.js';
	import { page as current } from '$app/state';
	import { pageLabel, pageText } from '#lib/domain/page-labels.js';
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
	/** The page the new block is taken from (not for bookmarks: they are that page). */
	const sourcePage = $derived(
		startDocument && Number.isInteger(Number(data.page)) && Number(data.page) >= 1
			? Number(data.page)
			: undefined
	);
	const showSource = $derived(!!startDocument && !!sourcePage && data.type !== 'manualPage');
	const taskIds = $derived(form?.taskIds ?? (data.task ? [data.task] : []));
</script>

<svelte:head>
	<title>Add {kindName(data.type).toLowerCase()} · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader
	title="Add {kindName(data.type).toLowerCase()}"
	back="{resolve('/v/[slug]/notebook/new', { slug: data.slug })}{current.url.search}"
/>

<main class="page">
	{#if showSource && startDocument && sourcePage}
		<p class="muted small">
			From <strong>{startDocument.title}, {pageText(sourcePage, startDocument.pageLabels)}</strong>
		</p>
	{/if}
	{#key form}
		<form
			method="POST"
			class="stack"
			enctype="multipart/form-data"
			data-saved="Block added"
			use:enhance
		>
			{#if showSource && startDocument && sourcePage}
				<input type="hidden" name="sourceDocument" value={startDocument.id} />
				<input type="hidden" name="sourcePage" value={sourcePage} />
			{/if}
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
			<Button type="submit" variant="primary" block>Save</Button>
		</form>
	{/key}
</main>
