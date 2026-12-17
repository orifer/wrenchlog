<script lang="ts">
	import type { Snippet } from 'svelte';

	let { level = 2, children }: { level?: 2 | 3; children: Snippet } = $props();
</script>

<svelte:element this={`h${level}`} class="label">{@render children()}</svelte:element>

<style>
	.label {
		font-family: var(--font-head);
		font-size: var(--text-md);
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--text);
	}
</style>
