<script lang="ts" module>
	export type Status = 'overdue' | 'soon' | 'ok';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	const LABELS: Record<Status, string> = { overdue: 'Overdue', soon: 'Due soon', ok: 'OK' };

	/**
	 * Status always in words, never colour alone. The default label can be replaced,
	 * e.g. with "Overdue by 834 km".
	 */
	let { status, children }: { status: Status; children?: Snippet } = $props();
</script>

<span class="tag {status}">
	{#if children}{@render children()}{:else}{LABELS[status]}{/if}
</span>

<style>
	.tag {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		padding: 2px var(--space-2);
		border-radius: var(--radius-xs);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		white-space: nowrap;
	}

	.overdue {
		background: var(--overdue-chip);
		color: var(--overdue-ink);
	}

	.soon {
		background: var(--soon-bg);
		color: var(--soon-ink);
		box-shadow: inset 0 0 0 1px var(--soon-line);
	}

	.ok {
		color: var(--muted);
		box-shadow: inset 0 0 0 1px var(--line);
	}
</style>
