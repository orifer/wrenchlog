<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

	type Props = {
		variant?: Variant;
		/** Full width of its container. */
		block?: boolean;
		/** Smaller text, for an add button beside a section label. Still a full touch target. */
		small?: boolean;
		/** Renders a link styled as a button. */
		href?: string;
		children: Snippet;
	} & Omit<HTMLButtonAttributes, 'children'> &
		Omit<HTMLAnchorAttributes, 'children' | 'href'>;

	let {
		variant = 'secondary',
		block = false,
		small = false,
		href,
		type = 'button',
		children,
		...rest
	}: Props = $props();
</script>

{#if href}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass a resolved path -->
	<a {href} class="button {variant}" class:block class:small {...rest as HTMLAnchorAttributes}>
		{@render children()}
	</a>
{:else}
	<button {type} class="button {variant}" class:block class:small {...rest as HTMLButtonAttributes}>
		{@render children()}
	</button>
{/if}

<style>
	.button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--space-2);
		min-height: var(--touch);
		padding: 0 var(--space-5);
		border-radius: var(--radius-md);
		border: 1.5px solid transparent;
		font-weight: 600;
		font-size: var(--text-md);
		text-decoration: none;
		cursor: pointer;
		white-space: nowrap;
	}

	.block {
		display: flex;
		width: 100%;
	}

	.small {
		padding: 0 var(--space-3);
		border-radius: var(--radius-sm);
		font-size: var(--text-sm);
	}

	/* The one main action of a screen. */
	.primary {
		min-height: 56px;
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 700;
	}

	.secondary {
		background: transparent;
		border-color: var(--accent);
		color: var(--accent-text);
	}

	.quiet {
		background: transparent;
		color: var(--text);
		border-color: var(--line);
	}

	/* Deleting and other actions that can't be undone. */
	.danger {
		background: transparent;
		color: var(--overdue-ink);
		border-color: var(--overdue-line);
	}

	.button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>
