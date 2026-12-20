<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { blockTitle, stepParts, withUnit } from '#lib/domain/notebook.js';
	import { pageText } from '#lib/domain/page-labels.js';
	import { convertValue } from '#lib/units.js';
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const block = $derived(data.block);
	const count = $derived(block.steps.length);
	const step = $derived(block.steps[data.step - 1]);
	const parts = $derived(stepParts(step.text, data.file.blocks));
	/** The value blocks this step refers to, each once, written out in full. */
	const values = $derived(
		[...new Set(parts.flatMap((p) => (p.kind === 'value' ? [p.blockId] : [])))].flatMap((id) => {
			const b = data.file.blocks.find((x) => x.id === id);
			return b?.type === 'value' ? [b] : [];
		})
	);
	const blockHref = $derived(resolve('/v/[slug]/notebook/[id]', { slug: data.slug, id: block.id }));
	const stepHref = (n: number) =>
		`${resolve('/v/[slug]/notebook/[id]/garage', { slug: data.slug, id: block.id })}?step=${n}`;
	const source = $derived(
		block.source ? data.file.documents.find((d) => d.id === block.source?.documentId) : undefined
	);
	const sourceHref = $derived(
		source && block.source
			? `${resolve('/v/[slug]/documents/[id]', { slug: data.slug, id: source.id })}?page=${block.source.page}&return=${encodeURIComponent(stepHref(data.step))}`
			: undefined
	);
	const imageHref = (id: string) => resolve('/v/[slug]/images/[id]', { slug: data.slug, id });
	const first = $derived(data.step === 1);
	const last = $derived(data.step === count);

	// Keep the screen on while working, where the browser can. It's let go when
	// the page is hidden, so it's asked for again on return.
	let awake = $state<'yes' | 'asking' | 'refused' | 'unsupported'>('asking');
	let lock: { release(): Promise<void> } | undefined;
	async function keepAwake() {
		const wl = (
			navigator as Navigator & {
				wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> };
			}
		).wakeLock;
		if (!wl) {
			awake = 'unsupported';
			return;
		}
		try {
			lock = await wl.request('screen');
			awake = 'yes';
		} catch {
			awake = 'refused';
		}
	}
	onMount(() => {
		void keepAwake();
		const again = () => {
			if (document.visibilityState === 'visible') void keepAwake();
		};
		document.addEventListener('visibilitychange', again);
		return () => {
			document.removeEventListener('visibilitychange', again);
			void lock?.release().catch(() => {});
		};
	});

	function onkeydown(e: KeyboardEvent) {
		if (e.altKey || e.ctrlKey || e.metaKey) return;
		const target = e.target as HTMLElement | null;
		if (target?.closest('input, textarea, select')) return;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- stepHref resolves
		if (e.key === 'ArrowRight' && !last) void goto(stepHref(data.step + 1));
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- stepHref resolves
		if (e.key === 'ArrowLeft' && !first) void goto(stepHref(data.step - 1));
		if (e.key === 'Escape') void goto(blockHref);
	}
</script>

<svelte:head>
	<title>Step {data.step} of {count} · {blockTitle(block)} · Wrenchlog</title>
</svelte:head>

<svelte:window {onkeydown} />

<div class="garage">
	<header class="top">
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- blockHref resolves -->
		<a class="close" href={blockHref} aria-label="Close garage mode">✕</a>
		<div class="where">
			<p class="title">{blockTitle(block)}</p>
			<p class="muted small num">Step {data.step} of {count}</p>
		</div>
	</header>
	<div
		class="progress"
		role="progressbar"
		aria-label="Steps done"
		aria-valuemin="1"
		aria-valuemax={count}
		aria-valuenow={data.step}
	>
		<span style:width="{(data.step / count) * 100}%"></span>
	</div>

	<main class="body">
		{#if first && (data.tools.length || data.parts.length)}
			<section class="need small">
				<h2 class="label">You'll need</h2>
				<p>{[...data.tools.map((t) => t.name), ...data.parts.map((p) => p.name)].join(' · ')}</p>
			</section>
		{/if}

		<p class="step" aria-live="polite">
			{#each parts as part, i (i)}
				{#if part.kind === 'text'}{part.text}{:else if part.kind === 'value'}<b class="ref num">
						{part.text}
					</b>{:else}<span class="ref missing">[—]</span>{/if}
			{/each}
		</p>

		{#if values.length}
			<ul class="values">
				{#each values as v (v.id)}
					<li>
						<p class="label">{blockTitle(v)}</p>
						{#each v.values as entry, i (i)}
							<p class="value num">
								{#if entry.conditions.length}<span class="muted when">
										{entry.conditions.join(', ')}
									</span>{/if}
								{withUnit(entry.value, v.unit)}
								{#if convertValue(entry.value, v.unit, data.units)}
									<span class="muted converted">
										≈ {convertValue(entry.value, v.unit, data.units)}
									</span>
								{/if}
							</p>
						{/each}
					</li>
				{/each}
			</ul>
		{/if}

		{#each step.imageIds as id (id)}
			<img class="picture" src={imageHref(id)} alt="For step {data.step}" />
		{/each}

		{#if sourceHref && source && block.source}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- sourceHref resolves -->
			<a class="manual" href={sourceHref}>
				Manual: {source.title}, {pageText(block.source.page, source.pageLabels)}
			</a>
		{/if}

		<p class="awake muted small">
			{#if awake === 'yes'}The screen stays on while this is open.{:else if awake === 'unsupported'}This
				browser can't keep the screen on: it may dim while you work.{:else if awake === 'refused'}The
				browser didn't let the screen stay on (a battery saver can stop it): it may dim while you
				work.{/if}
		</p>
	</main>

	<nav class="buttons" aria-label="Steps">
		{#if first}
			<span class="button off" aria-hidden="true">Back</span>
		{:else}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- stepHref resolves -->
			<a class="button" href={stepHref(data.step - 1)}>Back</a>
		{/if}
		{#if last}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- blockHref resolves -->
			<a class="button primary" href={blockHref}>Done</a>
		{:else}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- stepHref resolves -->
			<a class="button primary" href={stepHref(data.step + 1)}>Next</a>
		{/if}
	</nav>
</div>

<style>
	.garage {
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		max-width: 52rem;
		margin: 0 auto;
	}

	.top {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
	}

	.close {
		display: grid;
		place-items: center;
		flex: none;
		width: 56px;
		height: 56px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--line);
		background: var(--surface);
		color: var(--text);
		font-size: var(--text-lg);
		text-decoration: none;
	}

	.where {
		min-width: 0;
	}

	.where p {
		margin: 0;
	}

	.title {
		font-weight: 600;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.progress {
		height: 4px;
		background: var(--line);
	}

	.progress span {
		display: block;
		height: 100%;
		background: var(--accent);
	}

	.body {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
		padding: var(--space-6) var(--space-4);
	}

	.label {
		margin: 0;
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.need p {
		margin: var(--space-1) 0 0;
	}

	.step {
		margin: 0;
		font-size: clamp(1.5rem, 5.5vw, 2.25rem);
		line-height: 1.35;
		overflow-wrap: anywhere;
	}

	.ref {
		color: var(--accent-text);
	}

	.ref.missing {
		color: var(--muted);
	}

	.values {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: var(--space-3);
	}

	.values li {
		padding: var(--space-4);
		border-radius: var(--radius-md);
		border: 1px solid var(--line);
		background: var(--surface);
	}

	.value {
		margin: var(--space-1) 0 0;
		font-size: var(--text-xl);
		font-weight: 700;
	}

	.when {
		display: block;
		font-size: var(--text-sm);
		font-weight: 400;
	}

	.converted {
		font-size: var(--text-sm);
		font-weight: 400;
	}

	.picture {
		max-width: 100%;
		border-radius: var(--radius-md);
		border: 1px solid var(--line);
	}

	.manual {
		display: inline-flex;
		align-items: center;
		align-self: flex-start;
		min-height: 56px;
		padding: 0 var(--space-4);
		border-radius: var(--radius-sm);
		border: 1.5px solid var(--accent);
		color: var(--accent-text);
		font-weight: 600;
		text-decoration: none;
	}

	.awake {
		margin: 0;
	}

	.buttons {
		position: sticky;
		bottom: 0;
		display: grid;
		grid-template-columns: 1fr 2fr;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4) calc(var(--space-3) + env(safe-area-inset-bottom));
		background: var(--bg);
		border-top: 1px solid var(--line);
	}

	.button {
		display: grid;
		place-items: center;
		min-height: 72px;
		border-radius: var(--radius-md);
		border: 1.5px solid var(--line);
		background: var(--surface);
		color: var(--text);
		font-size: var(--text-lg);
		font-weight: 700;
		text-decoration: none;
	}

	.button.primary {
		border-color: var(--accent);
		background: var(--accent);
		color: var(--on-accent);
	}

	.button.off {
		opacity: 0.4;
	}
</style>
