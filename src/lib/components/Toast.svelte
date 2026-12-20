<script lang="ts">
	import { toast } from '#lib/toast.svelte.js';
	import Icon from './Icon.svelte';
</script>

<!-- The live region is always there, so a screen reader hears each new line. -->
<div class="region" aria-live="polite" aria-atomic="true">
	{#if toast.current}
		{#key toast.current.key}
			<p class="toast">
				<Icon name="check" size={18} />
				<span>{toast.current.text}</span>
			</p>
		{/key}
	{/if}
</div>

<style>
	.region {
		position: fixed;
		left: 0;
		right: 0;
		bottom: calc(var(--space-5) + env(safe-area-inset-bottom));
		display: flex;
		justify-content: center;
		padding: 0 var(--space-4);
		pointer-events: none;
		z-index: 5;
	}

	/* On a vehicle's tabs it sits above the tab bar and the Log service button. */
	:global(body:has(.tabbar)) .region {
		bottom: calc(148px + env(safe-area-inset-bottom));
	}

	.toast {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		max-width: var(--content-max);
		margin: 0;
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		background: var(--text);
		color: var(--bg);
		font-weight: 600;
		box-shadow: 0 6px 20px rgb(0 0 0 / 0.25);
		animation: rise 160ms ease-out;
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(8px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.toast {
			animation: none;
		}
	}

	@media (min-width: 64rem) {
		:global(body:has(.tabbar)) .region {
			bottom: calc(var(--space-5) + env(safe-area-inset-bottom));
			padding-left: var(--side-width);
		}
	}
</style>
