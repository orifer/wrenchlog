<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Button } from '#lib';
</script>

<svelte:head>
	<title>{page.status} · Wrenchlog</title>
</svelte:head>

<main class="page">
	<h1>{page.status === 404 ? 'Not found' : 'Something went wrong'}</h1>
	<p class="muted">
		{page.status === 404
			? (page.error?.message ?? "This page doesn't exist.")
			: page.status < 500 && page.error?.message
				? page.error.message
				: 'The app hit a problem. The details are in the container log.'}
	</p>
	<div><Button href={resolve('/garage')}>Go to the garage</Button></div>
</main>

<style>
	.page {
		padding-top: var(--space-8);
		gap: var(--space-4);
	}
</style>
