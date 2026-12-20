<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { enhance } from '../enhance';
	import { formatDistance } from '../format';
	import type { DistanceUnit } from '../units';
	import Button from './Button.svelte';
	import KmCheck from './KmCheck.svelte';
	import TextField from './TextField.svelte';

	/**
	 * Update km as a small sheet over the current tab, so the screen behind stays in view.
	 * The form posts to the Update km page's own action (`action`), which stays a page of
	 * its own for links, the home-screen shortcut and browsers without scripts. A saved
	 * reading closes the sheet and refreshes the tab behind; a questioned one shows why,
	 * as the page does.
	 */
	let {
		open = $bindable(false),
		action,
		slug,
		unit,
		currentKm,
		today
	}: {
		open?: boolean;
		/** The Update km page, whose default action stores the reading. */
		action: string;
		slug: string;
		unit: DistanceUnit;
		currentKm?: number;
		today: string;
	} = $props();

	type Answer = {
		values?: Record<string, string>;
		errors?: Record<string, string>;
		kmEntry?: string;
		confirmKm?: boolean;
	};

	let dialog = $state<HTMLDialogElement>();
	let answer = $state<Answer>({});
	const title = $derived(unit === 'mi' ? 'Update miles' : 'Update km');

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) {
			answer = {};
			dialog.showModal();
		} else if (!open && dialog.open) dialog.close();
	});

	/** The reading was stored when the action sends the browser back to the vehicle. */
	function saved(location: string): boolean {
		return new URL(location, window.location.href).pathname === `/v/${slug}`;
	}
</script>

<dialog
	bind:this={dialog}
	class="sheet"
	aria-labelledby="km-sheet-title"
	onclose={() => (open = false)}
	onclick={(e) => {
		// A tap on the dimmed screen around the sheet closes it.
		if (e.target === dialog) open = false;
	}}
>
	{#if open}
		<div class="inner">
			<div class="head">
				<h2 id="km-sheet-title">{title}</h2>
				<button type="button" class="close" aria-label="Close" onclick={() => (open = false)}>
					<svg
						width="20"
						height="20"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.2"
						aria-hidden="true"
					>
						<path d="M6 6l12 12M18 6 6 18" />
					</svg>
				</button>
			</div>
			<form
				method="POST"
				{action}
				class="stack"
				data-saved="Km updated"
				use:enhance={() =>
					async ({ result }) => {
						if (result.type === 'redirect' && saved(result.location)) {
							open = false;
							await invalidateAll();
						} else if (result.type === 'failure') {
							answer = result.data ?? {};
						}
					}}
			>
				<TextField
					label="Odometer"
					name="km"
					inputmode="numeric"
					{unit}
					required
					autofocus
					autocomplete="off"
					hint={currentKm !== undefined
						? `Last known: ${formatDistance(currentKm, unit)}`
						: undefined}
					value={answer.values?.km ?? ''}
					error={answer.errors?.km}
				/>
				<KmCheck
					entry={answer.kmEntry}
					confirm={answer.confirmKm}
					value={answer.values?.km ?? ''}
					{unit}
				/>
				<TextField
					label="Date"
					name="date"
					type="date"
					required
					max={today}
					value={answer.values?.date ?? today}
					error={answer.errors?.date}
				/>
				<Button type="submit" variant="primary" block>Save</Button>
			</form>
		</div>
	{/if}
</dialog>

<style>
	/* A sheet from the bottom on a phone; a small panel in the middle on a desktop. */
	.sheet {
		width: 100%;
		max-width: var(--content-max);
		margin: auto auto 0;
		padding: 0;
		border: 1px solid var(--line);
		border-bottom: 0;
		border-radius: var(--radius-lg) var(--radius-lg) 0 0;
		background: var(--bg);
		color: var(--text);
	}

	.sheet::backdrop {
		background: rgb(0 0 0 / 0.45);
	}

	.inner {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: var(--space-4) var(--space-4) calc(var(--space-6) + env(safe-area-inset-bottom));
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.close {
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		margin-right: calc(-1 * var(--space-2));
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text);
		cursor: pointer;
	}

	@media (min-width: 64rem) {
		.sheet {
			max-width: 28rem;
			margin: auto;
			border-bottom: 1px solid var(--line);
			border-radius: var(--radius-lg);
		}
	}
</style>
