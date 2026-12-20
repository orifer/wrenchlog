<script lang="ts">
	import type { Snippet } from 'svelte';

	/** Screen title with an optional back link and an action on the right. */
	let {
		title,
		back,
		backLabel = 'Back',
		action
	}: { title?: string; back?: string; backLabel?: string; action?: Snippet } = $props();
</script>

<header class="header">
	{#if back}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass a resolved path -->
		<a class="back" href={back} aria-label={backLabel}>
			<svg
				width="22"
				height="22"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				aria-hidden="true"
			>
				<path d="M15 6l-6 6 6 6" />
			</svg>
		</a>
	{/if}
	{#if title}<h1>{title}</h1>{:else}<span class="spacer"></span>{/if}
	{#if action}<div class="action">{@render action()}</div>{/if}
</header>

<style>
	.header {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		width: 100%;
		max-width: var(--content-max);
		min-height: 56px;
		margin: 0 auto;
		padding: var(--space-3) var(--space-4) var(--space-2);
	}

	.back {
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		margin-left: calc(-1 * var(--space-2));
		color: var(--text);
		border-radius: var(--radius-sm);
	}

	h1,
	.spacer {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.action {
		flex: none;
	}
</style>
