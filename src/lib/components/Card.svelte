<script lang="ts">
	import type { Snippet } from 'svelte';

	type Tone = 'plain' | 'overdue' | 'soon';

	let {
		tone = 'plain',
		element = 'div',
		children
	}: { tone?: Tone; element?: 'div' | 'section' | 'article' | 'li'; children: Snippet } = $props();
</script>

<svelte:element this={element} class="card {tone}">
	{@render children()}
</svelte:element>

<style>
	.card {
		padding: var(--space-4);
		border-radius: var(--radius-lg);
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.overdue {
		background: var(--overdue-bg);
		border-color: var(--overdue-line);
		color: var(--overdue-ink);
	}

	.soon {
		background: var(--soon-bg);
		border: 1.5px solid var(--soon-line);
		color: var(--soon-ink);
	}
</style>
