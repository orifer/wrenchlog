<script lang="ts">
	import { resolve } from '$app/paths';
	import { BlockForm, Button, PageCropper, PageHeader } from '#lib';
	import { pageText } from '#lib/domain/page-labels.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const doc = $derived(data.document);
	const where = $derived(`${doc.title}, ${pageText(data.page, doc.pageLabels)}`);
	const carry = $derived(`?document=${doc.id}&page=${data.page}`);
	const viewer = $derived(
		`${resolve('/v/[slug]/documents/[id]', { slug: data.slug, id: doc.id })}?page=${data.page}`
	);

	let cropper = $state<{ crop(): Promise<File>; wholePage(): void }>();
	let picture = $state<File>();
	let busy = $state(false);
	let problem = $state('');

	async function use() {
		if (!cropper) return;
		busy = true;
		problem = '';
		try {
			picture = await cropper.crop();
			window.scrollTo({ top: 0 });
		} catch {
			problem = "The picture couldn't be made. Try again.";
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Crop part of the page · {doc.title} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Crop part of the page" back={viewer} />

<main class="page">
	<p class="muted small">From <strong>{where}</strong></p>

	<!-- The page stays loaded while saving, so going back keeps the box where it was. -->
	<div class="step" hidden={!!picture}>
		<p class="small">Drag the corners around the part to keep, or drag the box to move it.</p>
		<PageCropper
			bind:this={cropper}
			url={resolve('/v/[slug]/documents/[id]/file', { slug: data.slug, id: doc.id })}
			page={data.page}
			name="page-{data.page}"
		/>
		{#if problem}<p class="error small" role="alert">{problem}</p>{/if}
		<div class="actions">
			<Button variant="primary" onclick={use} disabled={busy}>
				{busy ? 'Making the picture…' : 'Use this part'}
			</Button>
			<Button variant="quiet" onclick={() => cropper?.wholePage()}>Whole page</Button>
		</div>
	</div>

	{#if picture}
		<!-- A plain form post: the add-block page saves it and comes back to the viewer. -->
		<form
			method="POST"
			class="stack"
			enctype="multipart/form-data"
			action="{resolve('/v/[slug]/notebook/new/[type]', {
				slug: data.slug,
				type: 'image'
			})}{carry}"
		>
			<input type="hidden" name="sourceDocument" value={doc.id} />
			<input type="hidden" name="sourcePage" value={data.page} />
			<BlockForm
				type="image"
				presetImage={picture}
				sections={data.file.sections}
				blocks={data.file.blocks}
				tasks={data.file.tasks}
				groups={data.file.groups}
				documents={data.file.documents}
			/>
			<Button type="submit" variant="primary" block>Save</Button>
			<div class="actions">
				<Button variant="quiet" onclick={() => (picture = undefined)}>Change the crop</Button>
			</div>
		</form>
	{/if}
</main>

<style>
	.page {
		gap: var(--space-4);
	}

	.step {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.step[hidden] {
		display: none;
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
</style>
