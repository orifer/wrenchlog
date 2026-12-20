<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, PageHeader } from '#lib';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const v = $derived(data.file.vehicle);
	const action = $derived(resolve('/v/[slug]/report/document', { slug: data.slug }));
</script>

<svelte:head>
	<title>Service history report · {v.name} · Wrenchlog</title>
</svelte:head>

<PageHeader
	title="Service history report"
	back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })}
/>

<main class="page">
	<p class="muted small">
		One page for a buyer: the vehicle's details, what's coming up, every task with when it was last
		done, every service, and the tyres and battery. It opens in any browser and prints to PDF. The
		notebook stays out, and receipts and photos are named, not shown.
	</p>
	<form method="GET" {action} class="stack" target="_blank" data-sveltekit-reload>
		<fieldset class="stack options">
			<legend class="label">Include</legend>
			<label class="check">
				<input type="checkbox" name="costs" checked />
				Costs
			</label>
			<label class="check">
				<input type="checkbox" name="notes" checked />
				Notes on services, tyres and the battery
			</label>
			<label class="check">
				<input type="checkbox" name="odometer" checked />
				Odometer readings
			</label>
			{#if v.vin}
				<label class="check">
					<input type="checkbox" name="vin" />
					The full VIN (otherwise only its last four characters)
				</label>
			{/if}
		</fieldset>
		<Button type="submit" variant="primary" block>Open the report</Button>
		<Button type="submit" name="download" value="1" formtarget="_self" block>
			Download as a file
		</Button>
	</form>
</main>

<style>
	.options {
		border: 0;
		padding: 0;
		margin: 0;
	}

	.check {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-height: var(--touch);
		cursor: pointer;
	}

	.check input {
		flex: none;
		width: 22px;
		height: 22px;
		margin: 0;
		accent-color: var(--accent);
	}
</style>
