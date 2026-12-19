<script lang="ts">
	import { componentWarnings } from '#lib/domain/components.js';
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { yearCosts } from '#lib/domain/costs.js';
	import { formatDate, formatMoney } from '#lib/format.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const v = $derived(data.file.vehicle);
	const makeModel = $derived([v.make, v.model, v.year].filter(Boolean).join(' '));
	const masked = (value?: string) => (value ? `•••• ${value.slice(-3)}` : '');
	const year = $derived(Number(data.today.slice(0, 4)));
	const spent = $derived(yearCosts(data.file, year, data.today).spent);
	const wished = $derived(data.file.tools.filter((t) => !t.owned).length);
	const toCheck = $derived(componentWarnings(data.file, data.today));
	const edit = $derived(resolve('/v/[slug]/edit', { slug: data.slug }));
</script>

<svelte:head>
	<title>More · {v.name} · Wrenchlog</title>
</svelte:head>

<main class="page">
	{#if v.status === 'archived'}
		<div class="archived-note">
			<p>This vehicle is archived: it's hidden from the start page and its history is kept.</p>
			<form method="POST" action="?/restore" use:enhance>
				<button class="link">Restore it</button>
			</form>
		</div>
	{/if}

	<section>
		<h2 class="label">Details</h2>
		<ul class="rows">
			<li>
				<a href={edit}>
					<span>Make &amp; model</span><span class="value num">{makeModel || '›'}</span>
				</a>
			</li>
			<li>
				<a href={edit}>
					<span>Plate · VIN</span><span class="value num">
						{[masked(v.licensePlate), masked(v.vin)].filter(Boolean).join(' · ') || '›'}
					</span>
				</a>
			</li>
			<li>
				<a href={edit}>
					<span>Owned since</span><span class="value num">
						{v.ownedSince ? formatDate(v.ownedSince) : '›'}
					</span>
				</a>
			</li>
		</ul>
	</section>

	<section>
		<h2 class="label">Maintenance</h2>
		<ul class="rows">
			<li>
				<a href={resolve('/v/[slug]/tasks', { slug: data.slug })}>
					<span>Schedule &amp; tasks</span><span class="value num">
						{data.file.tasks.length} task{data.file.tasks.length === 1 ? '' : 's'}
					</span>
				</a>
			</li>
			<li>
				<a href={resolve('/v/[slug]/groups', { slug: data.slug })}>
					<span>Groups</span><span class="value num">{data.file.groups.length}</span>
				</a>
			</li>
			<li>
				<a href={resolve('/v/[slug]/parts', { slug: data.slug })}>
					<span>Parts</span><span class="value num">{data.file.parts.length || '›'}</span>
				</a>
			</li>
			<li>
				<a href={resolve('/v/[slug]/tools', { slug: data.slug })}>
					<span>Tools &amp; wishlist</span><span class="value num">
						{wished ? `${wished} to buy` : data.file.tools.length || '›'}
					</span>
				</a>
			</li>
			<li>
				<a href={resolve('/v/[slug]/tyres', { slug: data.slug })}>
					<span>Tyres &amp; battery</span><span class="value num" class:warn={toCheck > 0}>
						{toCheck ? `${toCheck} to check` : '›'}
					</span>
				</a>
			</li>
		</ul>
	</section>

	<section>
		<h2 class="label">Money</h2>
		<ul class="rows">
			<li>
				<a href={resolve('/v/[slug]/costs', { slug: data.slug })}>
					<span>Costs</span><span class="value num">
						{spent ? `${formatMoney(spent, data.currency)} in ${year}` : '›'}
					</span>
				</a>
			</li>
			<li>
				<a href={edit}>
					<span>Yearly budget</span><span class="value num">
						{v.maintenanceBudget !== undefined
							? formatMoney(v.maintenanceBudget, data.currency)
							: '›'}
					</span>
				</a>
			</li>
			<li>
				<a href={edit}>
					<span>Workshop price</span><span class="value num">
						{v.workshopPrice !== undefined ? formatMoney(v.workshopPrice, data.currency) : '›'}
					</span>
				</a>
			</li>
		</ul>
	</section>

	<section>
		<h2 class="label">Notebook</h2>
		<ul class="rows">
			<li>
				<a href={resolve('/v/[slug]/documents', { slug: data.slug })}>
					<span>Manuals &amp; documents</span><span class="value num">
						{data.file.documents.length || '›'}
					</span>
				</a>
			</li>
			<li>
				<a href={resolve('/v/[slug]/notebook/sections', { slug: data.slug })}>
					<span>Sections</span><span class="value num">{data.file.sections.length}</span>
				</a>
			</li>
		</ul>
	</section>

	<section>
		<h2 class="label">Data</h2>
		<ul class="rows">
			<li>
				<a href={resolve('/v/[slug]/export', { slug: data.slug })} download data-sveltekit-reload>
					<span>Export vehicle</span><span class="value">Wrenchlog file</span>
				</a>
			</li>
			{#if data.exportLarge}
				<li class="warning small">
					With its documents the file is about {Math.round(data.exportBytes / 1024 / 1024)} MB. Through
					a Cloudflare tunnel on the free plan, uploads over 100 MB are refused: import it at the server's
					local address, or export without documents and upload the PDFs again.
				</li>
			{/if}
			{#if data.file.documents.length}
				<li>
					<a
						href="{resolve('/v/[slug]/export', { slug: data.slug })}?documents=0"
						download
						data-sveltekit-reload
					>
						<span>Export without documents</span><span class="value">Smaller file</span>
					</a>
				</li>
			{/if}
			<li>
				<a href={resolve('/v/[slug]/report', { slug: data.slug })}>
					<span>Service history report</span><span class="value">For a buyer</span>
				</a>
			</li>
			{#if v.status === 'active'}
				<li>
					<form
						method="POST"
						action="?/archive"
						use:enhance={({ cancel }) => {
							if (
								!confirm(
									`Archive ${v.name}? It's hidden from the start page; you can restore it from the garage.`
								)
							)
								cancel();
						}}
					>
						<button><span>Archive vehicle</span><span class="value">›</span></button>
					</form>
				</li>
			{/if}
			<li>
				<a class="danger" href={resolve('/v/[slug]/delete', { slug: data.slug })}>
					<span>Delete vehicle</span><span class="value">›</span>
				</a>
			</li>
		</ul>
	</section>

	<section>
		<h2 class="label">App</h2>
		<ul class="rows">
			<li><a href={resolve('/garage')}><span>Garage</span><span class="value">›</span></a></li>
			<li><a href={resolve('/settings')}><span>Settings</span><span class="value">›</span></a></li>
		</ul>
	</section>
</main>

<style>
	.page {
		gap: var(--space-5);
	}

	section {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.label {
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		color: var(--muted);
	}

	.warning {
		padding: var(--space-3) var(--space-4);
		background: var(--overdue-bg);
		color: var(--overdue-ink);
	}

	.rows a,
	.rows button {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		width: 100%;
		min-height: 48px;
		padding: 0 var(--space-4);
		border: 0;
		background: none;
		color: var(--text);
		font-size: var(--text-md);
		text-align: left;
		text-decoration: none;
		cursor: pointer;
	}

	.value.warn {
		color: var(--overdue-ink);
		font-weight: 600;
	}

	.value {
		max-width: 55%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--muted);
		font-size: var(--text-sm);
	}

	.danger {
		color: var(--overdue-ink) !important;
	}

	.archived-note {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-md);
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.link {
		padding: 0;
		border: 0;
		background: none;
		color: var(--accent-text);
		font-weight: 600;
		cursor: pointer;
	}
</style>
