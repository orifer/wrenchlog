<script lang="ts">
	import { enhance, LOGIN_RAN_OUT } from '#lib/enhance.js';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button, FormMessage, PageHeader, VehicleForm } from '#lib';
	import { notAWrenchlogFile } from '#lib/transfer-messages.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let importing = $state(false);
	let importError = $state<string | undefined>();

	/**
	 * Sends the file as it is, to be read piece by piece on the server, so a
	 * vehicle with large manuals imports without filling the server's memory.
	 * Without scripts the form posts to ?/import instead.
	 */
	async function sendImport(event: SubmitEvent) {
		if (event.defaultPrevented) return;
		event.preventDefault();
		const formElement = event.currentTarget as HTMLFormElement;
		const file = (formElement.elements.namedItem('file') as HTMLInputElement).files?.[0];
		importError = undefined;
		if (!file) {
			importError = 'Choose a Wrenchlog file to import';
			delete formElement.dataset.sending;
			return;
		}
		// The server stops reading a file it can't use, which the browser reports
		// as a failed upload; this says what's wrong instead.
		const wrong = notAWrenchlogFile(new Uint8Array(await file.slice(0, 64).arrayBuffer()));
		if (wrong) {
			importError = wrong;
			delete formElement.dataset.sending;
			return;
		}
		importing = true;
		try {
			const response = await fetch(resolve('/garage/import'), {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: file,
				// A login that ran out answers with a redirect to the login page.
				redirect: 'manual'
			});
			if (response.type === 'opaqueredirect') {
				importError = LOGIN_RAN_OUT;
				return;
			}
			const result = (await response.json().catch(() => ({}))) as { slug?: string; error?: string };
			if (response.ok && result.slug) {
				await goto(resolve('/v/[slug]/(tabs)', { slug: result.slug }));
				return;
			}
			importError = result.error ?? `The import failed (the server answered ${response.status}).`;
		} catch {
			importError = "The file couldn't be sent. Check the connection and try again.";
		} finally {
			importing = false;
			delete formElement.dataset.sending;
		}
	}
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
	<form method="POST" action="?/create" class="stack" data-saved="Vehicle added" use:enhance>
		<VehicleForm distance={data.distance} mode="new" values={form?.values} errors={form?.errors} />
		<Button type="submit" variant="primary" block>Add vehicle</Button>
	</form>

	<section class="stack import" aria-labelledby="import-title">
		<h2 id="import-title">Or import a Wrenchlog file</h2>
		<p class="muted small">
			A vehicle exported from Wrenchlog, with its tasks and history. It's added as a new vehicle;
			nothing here is replaced.
		</p>
		<form
			method="POST"
			action="?/import"
			enctype="multipart/form-data"
			class="stack"
			onsubmit={sendImport}
			data-streamed
		>
			<label class="file">
				<span class="small">Wrenchlog file</span>
				<input type="file" name="file" accept=".json,application/json" required />
			</label>
			<FormMessage error={importError ?? form?.importError} />
			<div>
				<Button type="submit" disabled={importing}>{importing ? 'Importing…' : 'Import'}</Button>
			</div>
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
