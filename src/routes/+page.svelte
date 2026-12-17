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
		Maintenance log for your vehicles. The garage, tasks and service log arrive in the first
		release.
	</p>
	<Button href={resolve('/design')}>See the design components</Button>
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
</style>
