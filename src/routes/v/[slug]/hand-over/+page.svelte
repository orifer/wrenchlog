<script lang="ts">
	import { resolve } from '$app/paths';
	import { Button, PageHeader } from '#lib';
	import { formatBytes } from '#lib/limits.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const v = $derived(data.file.vehicle);
	const action = $derived(resolve('/v/[slug]/export', { slug: data.slug }));

	let documents = $state(true);
	let attachments = $state(true);
	const bytes = $derived(
		data.sizes.vehicle +
			Math.ceil(
				((data.sizes.images +
					(documents ? data.sizes.documents : 0) +
					(attachments ? data.sizes.attachments : 0)) *
					4) /
					3
			)
	);
	const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
</script>

<svelte:head>
	<title>Export vehicle · {v.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Export vehicle" back={resolve('/v/[slug]/(tabs)/more', { slug: data.slug })} />

<main class="page">
	<p class="muted small">
		One Wrenchlog file with the whole vehicle: its schedule, history, tyres, battery, parts and
		notebook. Import it in another Wrenchlog, or give it to the next owner. Untick what is yours
		alone.
	</p>
	<form method="GET" {action} class="stack" data-sveltekit-reload>
		<input type="hidden" name="picked" value="1" />
		<fieldset class="stack options">
			<legend class="label">Include</legend>
			<label class="check">
				<input type="checkbox" name="include" value="costs" checked />
				<span>
					Costs and prices
					<span class="muted small hint">
						Insurance, tax and other costs, what each service cost, part and tool prices, the
						budget. Receipts have their own box below.
					</span>
				</span>
			</label>
			<label class="check">
				<input type="checkbox" name="include" value="tools" checked />
				<span>
					Tools and the wishlist
					<span class="muted small hint">{plural(data.file.tools.length, 'tool')}</span>
				</span>
			</label>
			<label class="check">
				<input type="checkbox" name="include" value="notes" checked />
				<span>
					Your notes
					<span class="muted small hint">
						On the vehicle, services, tyres, the battery, parts and odometer readings. The notebook
						always goes in.
					</span>
				</span>
			</label>
			<label class="check">
				<input type="checkbox" name="include" value="attachments" bind:checked={attachments} />
				<span>
					Receipts and photos on services
					<span class="muted small hint">
						{plural(data.attachmentCount, 'file')}{data.attachmentCount
							? `, ${formatBytes(data.sizes.attachments)}`
							: ''}
					</span>
				</span>
			</label>
			<label class="check">
				<input type="checkbox" name="include" value="documents" bind:checked={documents} />
				<span>
					Manuals and documents
					<span class="muted small hint">
						{plural(data.file.documents.length, 'PDF')}{data.file.documents.length
							? `, ${formatBytes(data.sizes.documents)}`
							: ''}
					</span>
				</span>
			</label>
		</fieldset>
		{#if bytes > data.tunnelLimit}
			<p class="warning small" role="status">
				This file is about {formatBytes(bytes)}. Through a Cloudflare tunnel on the free plan,
				uploads over 100 MB are refused: import it at the server's local address, or leave the
				manuals out and upload them again.
			</p>
		{/if}
		<Button type="submit" variant="primary" block>Download the Wrenchlog file</Button>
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
		padding: var(--space-1) 0;
		cursor: pointer;
	}

	.check input {
		flex: none;
		width: 22px;
		height: 22px;
		margin: 0;
		accent-color: var(--accent);
	}

	.hint {
		display: block;
	}

	.warning {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-sm);
		background: var(--overdue-bg);
		color: var(--overdue-ink);
	}
</style>
