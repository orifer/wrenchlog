<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { Button, FormMessage, TextField } from '#lib';
	import { page } from '$app/state';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	const expired = $derived(page.url.searchParams.has('expired'));
	let busy = $state(false);
</script>

<svelte:head>
	<title>Log in · Wrenchlog</title>
</svelte:head>

<main class="auth">
	<h1>Wrenchlog</h1>
	{#if expired && !form?.error}
		<p class="form-refused" role="alert">
			Your login ran out, so what you last sent wasn’t saved. Log in, then enter it again.
		</p>
	{/if}
	<form
		method="POST"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update();
				busy = false;
			};
		}}
	>
		<TextField
			label="Password"
			name="password"
			type="password"
			autocomplete="current-password"
			required
		/>
		<FormMessage error={form?.error} />
		<Button type="submit" variant="primary" block disabled={busy} busyLabel="Logging in">
			Log in
		</Button>
	</form>
	<p class="muted small">
		You'll stay logged in on this device for 90 days, renewed whenever you use it.
	</p>
</main>

<style>
	.auth {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
		max-width: 26rem;
		margin: 0 auto;
		padding: var(--space-8) var(--space-5);
	}

	h1 {
		font-size: var(--text-2xl);
	}

	form {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.small {
		font-size: var(--text-sm);
	}
</style>
