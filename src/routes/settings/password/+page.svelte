<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, FormMessage, PageHeader, TextField } from '#lib';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head>
	<title>Change password · Wrenchlog</title>
</svelte:head>

<PageHeader title="Change password" back={resolve('/settings')} backLabel="Back to settings" />

<main class="page">
	<form
		method="POST"
		class="stack"
		data-saved="Password changed. Other devices have been logged out."
		use:enhance
	>
		<TextField
			label="Current password"
			name="current"
			type="password"
			autocomplete="current-password"
			required
		/>
		<TextField
			label="New password"
			name="password"
			type="password"
			autocomplete="new-password"
			minlength={10}
			required
			hint="At least 10 characters."
		/>
		<TextField
			label="Repeat new password"
			name="confirm"
			type="password"
			autocomplete="new-password"
			required
		/>
		<p class="muted small">Every other device will need to log in again.</p>
		<FormMessage error={form?.error} />
		<Button type="submit" variant="primary" block>Change password</Button>
	</form>
</main>
