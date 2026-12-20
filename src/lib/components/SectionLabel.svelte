<script lang="ts">
	// The look is the global .label class in base.css, shared with plain h2 and legend labels.
	import type { Snippet } from 'svelte';

	let { level = 2, children }: { level?: 2 | 3; children: Snippet } = $props();
</script>

<svelte:element this={`h${level}`} class="label">{@render children()}</svelte:element>
