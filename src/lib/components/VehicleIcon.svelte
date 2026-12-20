<script lang="ts">
	import type { VehicleColour, VehicleType } from '../schemas/vehicle';

	let {
		type,
		active = true,
		colour
	}: { type: VehicleType; active?: boolean; colour?: VehicleColour } = $props();
</script>

<span
	class="icon"
	class:active
	style:background={colour ? `var(--vc-${colour}-bg)` : undefined}
	style:color={colour ? `var(--vc-${colour}-ink)` : undefined}
	aria-hidden="true"
>
	<svg
		width="30"
		height="30"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="1.8"
		stroke-linecap="round"
		stroke-linejoin="round"
	>
		{#if type === 'motorcycle'}
			<circle cx="5" cy="16" r="3" /><circle cx="19" cy="16" r="3" />
			<path d="M5 16l4-6h5l3 6M9 10l-1-3H6M14 10l2-3h2" />
		{:else if type === 'car'}
			<path d="M3 16v-3l2-5h14l2 5v3H3z" /><circle cx="7" cy="17" r="2" /><circle
				cx="17"
				cy="17"
				r="2"
			/><path d="M5 12h14" />
		{:else}
			<path
				d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"
			/>
		{/if}
	</svg>
</span>

<style>
	.icon {
		display: grid;
		place-items: center;
		flex: none;
		width: 52px;
		height: 52px;
		border-radius: var(--radius-md);
		background: var(--nav);
		color: var(--muted);
	}

	.active {
		color: var(--text);
	}
</style>
