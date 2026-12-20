<script lang="ts">
	import { formatNumber } from '../format';
	/**
	 * Shown under an odometer field the server questioned: a link to the
	 * reading or service the value clashes with, or a box to confirm a value
	 * far beyond the usual distance.
	 */
	let {
		entry,
		confirm = false,
		value,
		unit
	}: {
		/** Path of the clashing entry. */
		entry?: string;
		confirm?: boolean;
		value: string;
		unit: string;
	} = $props();

	// The value as typed, with thousands separators: "414800" → "414,800".
	const shown = $derived.by(() => {
		const digits = value.replace(/[.,\s]/g, '');
		return /^\d+$/.test(digits) ? formatNumber(Number(digits)) : value;
	});
</script>

{#if entry}
	<p class="small">
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the server builds the path -->
		<a href={entry}>Open that entry</a> if it's the one that's wrong.
	</p>
{/if}
{#if confirm}
	<label class="check small">
		<input type="checkbox" name="confirmKm" />
		Yes, {shown}
		{unit} is right
	</label>
{/if}

<style>
	p {
		margin: 0;
	}

	.check {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: var(--touch);
	}

	.check input {
		width: 22px;
		height: 22px;
		accent-color: var(--accent);
	}
</style>
