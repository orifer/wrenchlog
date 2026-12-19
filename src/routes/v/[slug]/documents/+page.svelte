<script lang="ts">
	import { MAX_DOCUMENT_BYTES } from '#lib/limits.js';
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, PageHeader, TextField } from '#lib';
	import { rangesFromPdfLabels } from '#lib/domain/page-labels.js';
	import { readPdfInfo } from '#lib/pdf.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const documents = $derived(
		[...data.file.documents].sort((a, b) => a.title.localeCompare(b.title))
	);
	const errors = $derived(form?.section === 'upload' ? form.errors : undefined);

	let pageCount = $state('');
	let pageLabels = $state('[]');
	let title = $state('');
	let reading = $state(false);
	let readError = $state('');
	let busy = $state(false);

	const size = (bytes: number) =>
		bytes >= 1024 * 1024
			? `${(bytes / 1024 / 1024).toFixed(1)} MB`
			: `${Math.max(1, Math.round(bytes / 1024))} KB`;

	/** Reads the page count (and any page labels) in the browser before upload. */
	async function choose(event: Event) {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		pageCount = '';
		readError = '';
		if (!file) return;
		reading = true;
		try {
			const info = await readPdfInfo(file);
			pageCount = String(info.pageCount);
			pageLabels = JSON.stringify(info.labels ? rangesFromPdfLabels(info.labels) : []);
			if (!title) title = info.title ?? file.name.replace(/\.pdf$/i, '');
		} catch {
			readError = "That file can't be read as a PDF.";
		} finally {
			reading = false;
		}
	}
</script>

<svelte:head>
	<title>Documents · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Documents" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })} />

<main class="page">
	<p class="muted small">
		Manuals and other PDFs for this vehicle. They open inside the app at the right page, on any
		device, and only the pages you look at are downloaded.
	</p>

	{#if documents.length}
		<ul class="rows">
			{#each documents as d (d.id)}
				<li class="doc">
					<a class="open" href={resolve('/v/[slug]/documents/[id]', { slug: data.slug, id: d.id })}>
						<span class="glyph num" aria-hidden="true">PDF</span>
						<span class="what">
							<span class="title">{d.title}</span>
							<span class="muted small num">
								{d.pageCount} pages · {size(data.sizes[d.id] ?? 0)}
							</span>
						</span>
					</a>
					<a
						class="settings small"
						href={resolve('/v/[slug]/documents/[id]/edit', { slug: data.slug, id: d.id })}
					>
						Settings
					</a>
				</li>
			{/each}
		</ul>
	{/if}

	<form
		method="POST"
		action="?/upload"
		enctype="multipart/form-data"
		class="stack upload"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update();
				busy = false;
			};
		}}
	>
		<h2 class="label">Add a PDF</h2>
		<div class="field">
			<label for="pdf-file">PDF file</label>
			<input
				id="pdf-file"
				type="file"
				name="file"
				data-max-bytes={MAX_DOCUMENT_BYTES}
				accept="application/pdf,.pdf"
				required
				onchange={choose}
			/>
			<p class="message" class:error={!!(errors?.file || readError)}>
				{errors?.file ??
					(readError ||
						(reading
							? 'Reading it…'
							: pageCount
								? `${pageCount} pages`
								: 'Up to 95 MB, e.g. a service manual'))}
			</p>
		</div>
		<input type="hidden" name="pageCount" value={pageCount} />
		<input type="hidden" name="pageLabels" value={pageLabels} />
		<TextField
			label="Title"
			name="title"
			maxlength={160}
			bind:value={title}
			hint="e.g. Service manual"
		/>
		<div>
			<Button type="submit" variant="primary" disabled={busy || reading || !pageCount}>
				{busy ? 'Uploading…' : 'Upload'}
			</Button>
		</div>
	</form>
</main>

<style>
	.page {
		gap: var(--space-5);
	}

	.doc {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding-right: var(--space-3);
	}

	.open {
		flex: 1;
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: 64px;
		padding: var(--space-2) var(--space-4);
		color: var(--text);
		text-decoration: none;
		min-width: 0;
	}

	.glyph {
		display: grid;
		place-items: center;
		flex: none;
		width: 40px;
		height: 48px;
		border-radius: 6px;
		background: var(--soon-bg);
		color: var(--accent-text);
		font-size: var(--text-xs);
		font-weight: 700;
	}

	.what {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.title {
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.settings {
		flex: none;
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		padding: 0 var(--space-2);
		color: var(--accent-text);
	}

	.label {
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	label {
		font-size: var(--text-sm);
		font-weight: 600;
	}

	input[type='file'] {
		min-height: var(--touch);
		font: inherit;
	}

	.message {
		font-size: var(--text-xs);
		color: var(--muted);
	}

	.message.error {
		color: var(--overdue-ink);
	}
</style>
