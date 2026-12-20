<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import { Button, FormMessage, PageHeader } from '#lib';
	import { kindName } from '#lib/domain/notebook.js';
	import { formatDistance, formatMoney } from '#lib/format.js';
	import type { ItemPlan } from '#lib/server/packs.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const notebook = $derived(resolve('/v/[slug]/(tabs)/notebook', { slug: data.slug }));
	const plan = $derived(data.plan);
	const taken = $derived(new Set(data.choices?.take ?? []));

	const groups = $derived(
		plan
			? {
					new: plan.blocks.filter((b) => b.status === 'new'),
					update: plan.blocks.filter((b) => b.status === 'update'),
					conflict: plan.blocks.filter((b) => b.status === 'conflict'),
					unavailable: plan.blocks.filter((b) => b.status === 'unavailable'),
					same: plan.blocks.filter((b) => b.status === 'same').length
				}
			: undefined
	);
	const tasksToShow = $derived(plan?.tasks.filter((t) => t.status !== 'same') ?? []);
	const sameTasks = $derived((plan?.tasks.length ?? 0) - tasksToShow.length);
	const nothingNew = $derived(
		!!plan &&
			!!groups &&
			groups.same + groups.unavailable.length === plan.blocks.length &&
			!tasksToShow.length &&
			![...plan.parts, ...plan.tools].some((i) => i.status === 'new')
	);

	/** What each new pack task is linked to, as chosen in its menu. */
	// Derived so it resets for each pack: the page stays mounted from the upload
	// form to the preview. Choosing in a menu writes a new object.
	let taskMap = $derived<Record<string, string>>({ ...(data.choices?.taskMap ?? {}) });
	let busy = $state(false);

	function interval(t: { intervalKm?: number; intervalMonths?: number }): string {
		const parts = [];
		if (t.intervalKm) parts.push(formatDistance(t.intervalKm, data.units.distance));
		if (t.intervalMonths)
			parts.push(`${t.intervalMonths} month${t.intervalMonths === 1 ? '' : 's'}`);
		return parts.join(' or ') || 'no interval';
	}
	const freeName = (id: string) => plan?.freeTasks.find((t) => t.id === id)?.name;

	/** "€12.79 · 2 links" */
	function itemDetail(i: ItemPlan): string {
		return [
			i.wishlist ? 'wishlist' : '',
			i.price !== undefined ? formatMoney(i.price, data.currency) : '',
			i.links ? `${i.links} link${i.links === 1 ? '' : 's'}` : ''
		]
			.filter(Boolean)
			.join(' · ');
	}
</script>

<svelte:head>
	<title>Import a pack · {data.file.vehicle.name} · Wrenchlog</title>
</svelte:head>

<PageHeader title="Import a pack" back={notebook} />

<main class="page">
	{#if form && 'done' in form && form.done}
		{@const d = form.done}
		<div class="done stack">
			<p role="status">
				<strong>Imported from “{form.packName}”.</strong>
				{#if d.added || d.updated || !(d.tasksAdded || d.tasksLinked || d.tasksUpdated)}
					{d.added} block{d.added === 1 ? '' : 's'} added, {d.updated} updated.
				{/if}
				{#if d.tasksAdded || d.tasksLinked || d.tasksUpdated}
					Tasks: {d.tasksAdded} added, {d.tasksLinked} linked to yours, {d.tasksUpdated} updated.
				{/if}
				{#if d.partsAdded || d.toolsAdded}
					{d.partsAdded} part{d.partsAdded === 1 ? '' : 's'} and {d.toolsAdded} tool{d.toolsAdded ===
					1
						? ''
						: 's'} added.
				{/if}
			</p>
			<div>
				{#if d.added || d.updated}
					<Button href={notebook} variant="primary">Open the notebook</Button>
				{:else}
					<Button href={resolve('/v/[slug]/(tabs)', { slug: data.slug })} variant="primary">
						See what's due
					</Button>
				{/if}
			</div>
		</div>
	{:else if plan && groups && data.token}
		<form
			method="POST"
			action="?/import"
			class="stack"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update();
					busy = false;
				};
			}}
		>
			<input type="hidden" name="token" value={data.token} />
			<section class="pack">
				<h2>{plan.pack.name}</h2>
				{#if plan.pack.version}<p class="muted small">Version {plan.pack.version}</p>{/if}
				{#if plan.pack.description}<p class="small">{plan.pack.description}</p>{/if}
			</section>

			{#each plan.documents as d (d.itemId)}
				<p class="note small" class:missing={!d.localId}>
					{#if d.localId}
						Page links open your copy of <strong>{d.title}</strong>.
						{#if d.addLabels}Its printed page numbers will be added too.{/if}
					{:else}
						<strong>{d.title}</strong> isn't uploaded to this vehicle, so its manual pages are left out
						and other blocks won't link to it. Upload the PDF, then import the pack again to add them.
					{/if}
				</p>
			{/each}

			{#if nothingNew}
				<p>Everything in this pack is already in the notebook. There's nothing new to import.</p>
			{/if}

			{#if tasksToShow.length}
				<section class="stack">
					<h3 class="label">Maintenance tasks</h3>
					<ul class="items">
						{#each tasksToShow as t (t.itemId)}
							<li>
								<p>
									<strong>{t.name}</strong> <span class="muted small">· {interval(t.pack)}</span>
								</p>
								{#if t.status === 'new'}
									<label class="small">
										<span class="visually-hidden">What to do with {t.name}</span>
										<select
											name="taskmap:{t.itemId}"
											bind:value={
												() => taskMap[t.itemId], (v) => (taskMap = { ...taskMap, [t.itemId]: v })
											}
										>
											{#each plan.freeTasks as f (f.id)}
												<option value={f.id}>It's my task “{f.name}”</option>
											{/each}
											<option value="new">Add it as a new task</option>
											<option value="skip">Don't take it</option>
										</select>
									</label>
									{#if t.guessed && taskMap[t.itemId] === t.localId}
										<p class="guess small">
											Picked because the names are alike. Check it's the same job.
										</p>
									{/if}
									{#if taskMap[t.itemId] && taskMap[t.itemId] !== 'new' && taskMap[t.itemId] !== 'skip'}
										<label class="check small">
											<input type="checkbox" name="interval:{t.itemId}" />
											Use the pack's interval ({interval(t.pack)}) for “{freeName(
												taskMap[t.itemId]
											)}”. Otherwise yours is kept.
										</label>
									{/if}
								{:else}
									<p class="small muted">
										{t.status === 'update'
											? 'Changed in the pack.'
											: 'Changed in the pack and by you.'}
										Yours: {interval(t.local ?? {})}.
									</p>
									<label class="check small">
										<input
											type="checkbox"
											name="take"
											value="task:{t.itemId}"
											checked={taken.has(`task:${t.itemId}`)}
										/>
										Use the pack's version
									</label>
								{/if}
							</li>
						{/each}
					</ul>
					{#if sameTasks}<p class="muted small">
							{sameTasks} task{sameTasks === 1 ? '' : 's'} already up to date.
						</p>{/if}
				</section>
			{/if}

			{#if groups.new.length}
				<section class="stack">
					<h3 class="label">New blocks</h3>
					<ul class="items">
						{#each groups.new as b (b.itemId)}
							<li>
								<label class="check">
									<input type="checkbox" name="take" value="block:{b.itemId}" checked />
									<span>
										<strong>{b.title}</strong> <span class="muted small">· {kindName(b.type)}</span>
									</span>
								</label>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if groups.update.length}
				<section class="stack">
					<h3 class="label">Updated in the pack</h3>
					<ul class="items">
						{#each groups.update as b (b.itemId)}
							<li>
								<label class="check">
									<input type="checkbox" name="take" value="block:{b.itemId}" checked />
									<span>
										<strong>{b.title}</strong> <span class="muted small">· {kindName(b.type)}</span>
									</span>
								</label>
								<p class="compare small"><span class="muted">Now:</span> {b.yours}</p>
								<p class="compare small"><span class="muted">Pack:</span> {b.theirs}</p>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if groups.conflict.length}
				<section class="stack">
					<h3 class="label">Changed by you and in the pack</h3>
					<p class="small muted">Yours are kept unless you pick the pack's version.</p>
					<ul class="items">
						{#each groups.conflict as b (b.itemId)}
							<li>
								<p>
									<strong>{b.title}</strong> <span class="muted small">· {kindName(b.type)}</span>
								</p>
								<p class="compare small"><span class="muted">Yours:</span> {b.yours}</p>
								<p class="compare small"><span class="muted">Pack:</span> {b.theirs}</p>
								<label class="check small">
									<input type="checkbox" name="take" value="block:{b.itemId}" />
									Use the pack's version
								</label>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#if groups.unavailable.length}
				<section class="stack">
					<h3 class="label">Can't be imported</h3>
					<ul class="items">
						{#each groups.unavailable as b (b.itemId)}
							<li>
								<p>
									<strong>{b.title}</strong> <span class="muted small">· {kindName(b.type)}</span>
								</p>
								<p class="small muted">{b.reason}</p>
							</li>
						{/each}
					</ul>
				</section>
			{/if}

			{#snippet items(title: string, kind: 'part' | 'tool', list: ItemPlan[])}
				{#if list.length}
					<section class="stack">
						<h3 class="label">{title}</h3>
						<ul class="items">
							{#each list as i (i.itemId)}
								<li>
									{#if i.status === 'new'}
										<label class="check">
											<input type="checkbox" name="take" value="{kind}:{i.itemId}" checked />
											<span>
												<strong>{i.name}</strong>
												{#if itemDetail(i)}<span class="muted small">· {itemDetail(i)}</span>{/if}
											</span>
										</label>
									{:else}
										<p>
											<strong>{i.name}</strong>
											<span class="muted small">
												· already here; the pack's task links are added
											</span>
										</p>
									{/if}
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			{/snippet}
			{@render items('Parts', 'part', plan.parts)}
			{@render items('Tools', 'tool', plan.tools)}

			{#if groups.same}
				<p class="muted small">
					{groups.same} block{groups.same === 1 ? '' : 's'} already up to date. Blocks you've deleted
					aren't added again unless they're listed as new.
				</p>
			{/if}

			<FormMessage error={form && 'error' in form ? form.error : undefined} />
			<div class="actions">
				<Button type="submit" variant="primary" disabled={busy || nothingNew}>
					{busy ? 'Importing…' : 'Import'}
				</Button>
				<Button type="submit" variant="quiet" formaction="?/cancel" formnovalidate>Cancel</Button>
			</div>
		</form>
	{:else}
		<p>
			A pack adds ready-made notebook blocks and maintenance tasks for a model of vehicle: torque
			values, procedures, manual pages. You'll see what it contains, and choose, before anything is
			added. Nothing you've changed is overwritten without asking.
		</p>
		{#if data.expired}
			<FormMessage error="This preview has expired. Choose the pack again." />
		{/if}
		<form method="POST" action="?/choose" enctype="multipart/form-data" class="stack" use:enhance>
			<div class="field">
				<label for="pack-file">Pack file</label>
				<input id="pack-file" type="file" name="file" accept=".json,application/json" required />
				<p class="message">A .wrenchlog-pack.json file</p>
			</div>
			<FormMessage error={form && 'error' in form ? form.error : undefined} />
			<div><Button type="submit" variant="primary">Preview</Button></div>
		</form>
	{/if}
</main>

<style>
	.guess {
		color: var(--soon-ink);
	}

	.page {
		gap: var(--space-4);
	}

	.pack h2 {
		font-family: var(--font-body);
		text-transform: none;
		letter-spacing: normal;
		font-size: var(--text-lg);
	}

	.note {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-sm);
		background: var(--soon-bg);
		color: var(--soon-ink);
	}

	.note.missing {
		background: var(--overdue-bg);
		color: var(--overdue-ink);
	}

	.label {
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.items {
		display: flex;
		flex-direction: column;
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--line);
		border-radius: var(--radius-lg);
		background: var(--surface);
	}

	.items li {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding: var(--space-3) var(--space-4);
	}

	.items li + li {
		border-top: 1px solid var(--line);
	}

	.check {
		display: flex;
		align-items: flex-start;
		gap: var(--space-2);
		min-height: 32px;
	}

	.check input {
		margin-top: 0.2em;
		width: 1.1em;
		height: 1.1em;
	}

	.compare {
		overflow-wrap: anywhere;
	}

	select {
		width: 100%;
		min-height: 40px;
	}

	.actions {
		display: flex;
		gap: var(--space-2);
	}

	.done {
		padding: var(--space-4);
		border-radius: var(--radius-lg);
		background: var(--surface);
		border: 1px solid var(--line);
	}
</style>
