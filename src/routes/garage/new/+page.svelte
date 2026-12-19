<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, FormMessage, PageHeader, VehicleForm } from '#lib';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Add vehicle · Wrenchlog</title>
</svelte:head>

<PageHeader title="Add vehicle" back={data.first ? undefined : resolve('/garage')} />

<main class="page">
	{#if data.first}
		<p class="muted">
			Welcome. Start with the vehicle you want to look after; you can add more later.
		</p>
	{/if}
	<form method="POST" action="?/create" class="stack" use:enhance>
		<VehicleForm distance={data.distance} mode="new" values={form?.values} errors={form?.errors} />
		<Button type="submit" variant="primary" block>Add vehicle</Button>
	</form>

	<section class="stack import" aria-labelledby="import-title">
		<h2 id="import-title">Or import a Wrenchlog file</h2>
		<p class="muted small">
			A vehicle exported from Wrenchlog, with its tasks and history. It's added as a new vehicle;
			nothing here is replaced.
		</p>
		<form method="POST" action="?/import" enctype="multipart/form-data" class="stack" use:enhance>
			<label class="file">
				<span class="small">Wrenchlog file</span>
				<input type="file" name="file" accept=".json,application/json" required />
			</label>
			<FormMessage error={form?.importError} />
			<div><Button type="submit">Import</Button></div>
		</form>
	</section>
</main>

<style>
	.import {
		padding-top: var(--space-6);
		border-top: 1px solid var(--line);
	}

	.import h2 {
		font-size: var(--text-lg);
	}

	.file {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		font-weight: 600;
	}

	.file input {
		min-height: var(--touch);
		font-weight: 400;
	}
</style>
