<script lang="ts">
	import { resolve } from '$app/paths';
	import { AppFooter, Button } from '#lib';
</script>

<svelte:head>
	<title>Wrenchlog</title>
</svelte:head>

<main>
	<h1>Wrenchlog</h1>
	<p class="muted">
		You're logged in. The garage, tasks and service log arrive in the next part of this release.
	</p>
	<div class="row">
		<Button href={resolve('/settings')}>Settings</Button>
		<Button variant="quiet" href={resolve('/design')}>Design components</Button>
	</div>
</main>

<AppFooter />

<style>
	main {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-4);
		max-width: var(--content-max);
		margin: 0 auto;
		padding: var(--space-8) var(--space-5);
	}

	h1 {
		font-size: var(--text-2xl);
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
</style>
