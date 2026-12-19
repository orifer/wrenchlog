<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, FormMessage, PageHeader, TextAreaField, TextField } from '#lib';
	import { formatDate } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const doc = $derived(data.document);
	const values: Record<string, string> = $derived(
		(form && 'values' in form ? form.values : undefined) ?? {
			title: doc.title,
			labels: data.labels
		}
	);
	const errors = $derived(form && 'errors' in form ? form.errors : undefined);
	const open = $derived(resolve('/v/[slug]/documents/[id]', { slug: data.slug, id: doc.id }));
</script>

<svelte:head>
	<title>{doc.title} · Settings · Wrenchlog</title>
</svelte:head>

<PageHeader title="Document" back={resolve('/v/[slug]/documents', { slug: data.slug })}>
	{#snippet action()}
		<Button variant="quiet" href={open}>Open</Button>
	{/snippet}
</PageHeader>

<main class="page">
	{#if data.fresh}
		<FormMessage
			success="Uploaded: {doc.pageCount} pages. Set the printed page numbers below if the manual has them, or open it."
		/>
	{/if}

	{#key form}
		<form
			method="POST"
			action="?/save"
			class="stack"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: false })}
		>
			<TextField
				label="Title"
				name="title"
				required
				maxlength={160}
				value={values.title ?? ''}
				error={errors?.title}
			/>
			<TextAreaField
				label="Printed page numbers (optional)"
				name="labels"
				rows={5}
				class="mono"
				placeholder="9-44 = 1.1"
				hint="One range per line: “9-44 = 1.1” means PDF pages 9 to 44 are numbered 1.1, 1.2 … Leave empty to use PDF page numbers ({doc.pageCount} pages)."
				value={values.labels ?? ''}
				error={errors?.labels}
			/>
			<div class="actions">
				<Button type="submit" variant="primary">Save</Button>
			</div>
			<FormMessage success={form && 'saved' in form ? 'Saved' : undefined} />
		</form>
	{/key}

	<p class="muted small">
		File: {doc.fileName || 'document.pdf'}. Uploaded {formatDate(doc.createdAt.slice(0, 10))}.
	</p>

	<form
		method="POST"
		action="?/delete"
		use:enhance={({ cancel }) => {
			const extra = data.used
				? ` ${data.used} notebook block${data.used === 1 ? ' refers' : 's refer'} to it: they're kept, without the link.`
				: '';
			if (!confirm(`Delete “${doc.title}”?${extra}`)) cancel();
		}}
	>
		<Button type="submit" variant="danger">Delete document</Button>
	</form>
</main>

<style>
	.page {
		gap: var(--space-5);
	}
</style>
