<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { Button, FormMessage, TextField } from '#lib';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head>
	<title>Set up · Wrenchlog</title>
</svelte:head>

<main class="auth">
	<h1>Wrenchlog</h1>
	<p class="muted">
		Welcome. Choose the password you'll use to open Wrenchlog. You'll stay logged in on each device
		for 90 days, renewed whenever you use it.
	</p>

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
			label="Setup code"
			name="code"
			autocomplete="off"
			autocapitalize="characters"
			spellcheck={false}
			required
			hint="Printed in the container log when the app starts, e.g. ABCD-EFGH."
		/>
		<TextField
			label="Password"
			name="password"
			type="password"
			autocomplete="new-password"
			minlength={10}
			required
			hint="At least 10 characters."
		/>
		<TextField
			label="Repeat password"
			name="confirm"
			type="password"
			autocomplete="new-password"
			required
		/>
		<FormMessage error={form?.error} />
		<Button type="submit" variant="primary" block disabled={busy} busyLabel="Setting up">
			Set password
		</Button>
	</form>
</main>

<style>
	.auth {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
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
</style>
