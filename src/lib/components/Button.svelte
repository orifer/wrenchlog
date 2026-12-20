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
		/** What a main button says while its form is sent. */
		busyLabel?: string;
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
		busyLabel = 'Saving',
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
		<!-- While its form is sent (data-busy, set by the shared enhance): a spinner, and on
		     a main button "Saving" in place of its words. -->
		<span class="spinner" aria-hidden="true"></span>
		<span class="words">{@render children()}</span>
		{#if variant === 'primary'}<span class="saving">{busyLabel}</span>{/if}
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

	.words {
		display: contents;
	}

	.spinner,
	.saving {
		display: none;
	}

	.button[data-busy] {
		cursor: progress;
	}

	.button[data-busy] .spinner {
		display: block;
		flex: none;
		width: 1em;
		height: 1em;
		border-radius: 50%;
		border: 2px solid currentColor;
		border-right-color: transparent;
		animation: spin 700ms linear infinite;
	}

	.primary[data-busy] .words {
		display: none;
	}

	.primary[data-busy] .saving {
		display: inline;
	}

	@keyframes spin {
		to {
			transform: rotate(1turn);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.button[data-busy] .spinner {
			animation-duration: 2s;
		}
	}

	/* Pressed and hover (U10): the main button darkens and gives a little; the others
	   take the pressed-row colour. */
	.button {
		transition:
			background-color 120ms,
			border-color 120ms,
			transform 80ms;
	}

	.primary:active:not(:disabled) {
		background: var(--accent-press);
		transform: scale(0.98);
	}

	.secondary:active:not(:disabled),
	.quiet:active:not(:disabled),
	.danger:active:not(:disabled) {
		background: var(--press);
	}

	@media (hover: hover) {
		.primary:hover:not(:disabled) {
			background: var(--accent-press);
		}

		.quiet:hover:not(:disabled) {
			border-color: var(--muted);
		}

		.secondary:hover:not(:disabled),
		.danger:hover:not(:disabled) {
			background: var(--press);
		}
	}

	.button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	/* Busy is not unavailable: it keeps its full colour, so "Saving" stays readable. */
	.button[data-busy]:disabled {
		opacity: 1;
		cursor: progress;
	}
</style>
