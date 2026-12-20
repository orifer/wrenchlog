<script lang="ts">
	import Icon from './Icon.svelte';
	import {
		BLOCK_KINDS,
		blockTitle,
		hostOf,
		kindName,
		stepParts,
		valueSummary,
		withUnit
	} from '../domain/notebook';
	import type { Block, VehicleDocument } from '../schemas/notebook';
	import { pageText } from '../domain/page-labels';
	import { convertValue, DEFAULT_UNITS, type Units } from '../units';

	/**
	 * One notebook block. "card" is the compact form used in lists (the whole
	 * card links to the block); "full" shows everything, on the block's page.
	 */
	let {
		block,
		blocks,
		sectionName,
		mode = 'card',
		href,
		valueHref,
		imageHref,
		documents = [],
		documentHref,
		units = DEFAULT_UNITS
	}: {
		block: Block;
		/** All the vehicle's blocks, to show the values steps refer to. */
		blocks: Block[];
		sectionName?: string;
		mode?: 'card' | 'full';
		href?: string;
		/** Link to a value block, from a step that refers to it. */
		valueHref?: (id: string) => string;
		/** Address of a stored image. */
		imageHref?: (id: string) => string;
		/** The vehicle's documents, for manual pages and sources. */
		documents?: VehicleDocument[];
		/** The viewer at a page; `block` marks it as opened from this block. */
		documentHref?: (id: string, page: number, block?: string) => string;
		/** Pressure and torque values in the other unit also show converted. */
		units?: Units;
	} = $props();

	const docOf = (id: string) => documents.find((d) => d.id === id);
	const manual = $derived(block.type === 'manualPage' ? docOf(block.documentId) : undefined);
	const heading = $derived(
		block.title ||
			(block.type === 'manualPage' && manual
				? `${manual.title}, ${pageText(block.page, manual.pageLabels)}`
				: blockTitle(block))
	);
	/** Manual pages open the page itself; everything else opens the block. */
	const coverHref = $derived(
		block.type === 'manualPage' && manual && documentHref
			? documentHref(manual.id, block.page, block.id)
			: href
	);
	const source = $derived(block.source ? docOf(block.source.documentId) : undefined);

	const card = $derived(mode === 'card');
	const STEPS_IN_CARD = 3;
	const ROWS_IN_CARD = 6;
	const conditional = $derived(
		block.type === 'value' &&
			(block.values.length > 1 || block.values.some((v) => v.conditions.length))
	);
</script>

{#snippet steptext(text: string)}
	{#each stepParts(text, blocks) as part, i (i)}
		{#if part.kind === 'text'}{part.text}{:else if part.kind === 'value'}
			{#if valueHref && !card}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths -->
				<a class="ref num" href={valueHref(part.blockId)} title={part.title}>{part.text}</a>
			{:else}<span class="ref num" title={part.title}>{part.text}</span>{/if}
		{:else}<span class="ref missing num" title="This value was removed">[—]</span>{/if}
	{/each}
{/snippet}

<article class="block" class:card class:pinned={block.pinned && card}>
	<p class="kind">
		<span class="kind-name">
			<Icon name={BLOCK_KINDS.find((k) => k.type === block.type)?.icon ?? 'note'} size={15} />
			{sectionName ? `${kindName(block.type)}\u00a0· ${sectionName}` : kindName(block.type)}
		</span>
		{#if block.pinned}<span class="pin" aria-label="Pinned">Pinned</span>{/if}
	</p>

	{#if block.type === 'value' && !conditional}
		<div class="value-row">
			<h3 class="title">
				{#if card && coverHref}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths -->
					<a class="cover" href={coverHref}>{heading}</a>
				{:else}{heading}{/if}
			</h3>
			<p class="big num">
				{valueSummary(block)}
				{#if convertValue(block.values[0].value, block.unit, units)}
					<span class="converted">≈ {convertValue(block.values[0].value, block.unit, units)}</span>
				{/if}
			</p>
		</div>
	{:else}
		{#if block.title || block.type !== 'note'}
			<h3 class="title">
				{#if card && coverHref}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths -->
					<a class="cover" href={coverHref}>{heading}</a>
				{:else}{heading}{/if}
			</h3>
		{:else if card && coverHref}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths -->
			<a class="cover visually-hidden" href={coverHref}>{heading}</a>
		{/if}

		{#if block.type === 'value'}
			<dl class="values">
				{#each block.values as v, i (i)}
					<div>
						<dt>{v.conditions.join(', ') || '—'}</dt>
						<dd class="num">
							{withUnit(v.value, block.unit)}
							{#if convertValue(v.value, block.unit, units)}
								<span class="converted">≈ {convertValue(v.value, block.unit, units)}</span>
							{/if}
						</dd>
					</div>
				{/each}
			</dl>
		{:else if block.type === 'table'}
			<div class="table-wrap">
				<table>
					<thead>
						<tr>
							{#each block.columns as c, i (i)}<th scope="col">{c}</th>{/each}
						</tr>
					</thead>
					<tbody>
						{#each card ? block.rows.slice(0, ROWS_IN_CARD) : block.rows as row, r (r)}
							<tr>
								{#each row as cell, i (i)}
									{#if i === 0}<th scope="row">{cell}</th>{:else}<td class="num">{cell}</td>{/if}
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			{#if card && block.rows.length > ROWS_IN_CARD}
				<p class="muted small">+{block.rows.length - ROWS_IN_CARD} more rows</p>
			{/if}
		{:else if block.type === 'steps'}
			{#if !card && (block.timeMinutes || block.difficulty)}
				<p class="muted small">
					{#if block.timeMinutes}About {block.timeMinutes} min{/if}
					{#if block.timeMinutes && block.difficulty}·{/if}
					{#if block.difficulty}{block.difficulty[0].toUpperCase() + block.difficulty.slice(1)}{/if}
				</p>
			{/if}
			<ol class="steps">
				{#each card ? block.steps.slice(0, STEPS_IN_CARD) : block.steps as step, i (i)}
					<li>{@render steptext(step.text)}</li>
				{/each}
			</ol>
			{#if card && block.steps.length > STEPS_IN_CARD}
				<p class="muted small">+{block.steps.length - STEPS_IN_CARD} more steps</p>
			{/if}
		{:else if block.type === 'note'}
			<p class="note" class:clamp={card}>{block.text}</p>
		{:else if block.type === 'checklist'}
			{@const done = block.items.filter((i) => i.done).length}
			{#if card}
				<p class="small">
					{block.items.length} item{block.items.length === 1 ? '' : 's'}{#if done}
						· {done} ticked{/if}
				</p>
			{/if}
		{:else if block.type === 'link'}
			<p class="small">
				{#if card}<span class="muted">{hostOf(block.url)}</span>{:else}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- an outside address -->
					<a href={block.url} target="_blank" rel="noopener noreferrer">{block.url}</a>
				{/if}
			</p>
			{#if block.note}<p class="note" class:clamp={card}>{block.note}</p>{/if}
		{:else if block.type === 'manualPage'}
			{#if manual}
				{#if block.title}
					<p class="small muted">
						{manual.title}, {pageText(block.page, manual.pageLabels, !card)}
					</p>
				{:else if !card}
					<p class="small muted">{pageText(block.page, manual.pageLabels, true)}</p>
				{/if}
				{#if !card && documentHref}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths -->
					<a class="open-page" href={documentHref(manual.id, block.page)}>Open the page</a>
				{/if}
			{:else}
				<p class="small muted">
					Page {block.page} of a document that isn't in this app any more. Edit the block to pick another
					one.
				</p>
			{/if}
		{:else if block.type === 'image'}
			{#if imageHref}
				{#if card}
					<img
						class="picture thumb"
						src={imageHref(block.imageId)}
						alt={block.caption || blockTitle(block)}
						loading="lazy"
					/>
				{:else}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths -->
					<a href={imageHref(block.imageId)} target="_blank" rel="noopener" class="picture-link">
						<img
							class="picture"
							src={imageHref(block.imageId)}
							alt={block.caption || blockTitle(block)}
						/>
					</a>
				{/if}
			{/if}
			{#if block.caption && block.caption !== heading}<p class="note" class:clamp={card}>
					{block.caption}
				</p>{/if}
		{/if}
	{/if}

	{#if !card && block.source}
		<p class="small muted source">
			From
			{#if source && documentHref}
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths -->
				<a href={documentHref(source.id, block.source.page)}>
					{source.title}, {pageText(block.source.page, source.pageLabels)}
				</a>
			{:else}page {block.source.page} of a document{/if}
		</p>
	{/if}

	{#if !card && block.tags.length}
		<ul class="tags" aria-label="Tags">
			{#each block.tags as tag (tag)}<li>{tag}</li>{/each}
		</ul>
	{/if}
</article>

<style>
	.block {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		min-width: 0;
	}

	.card {
		position: relative;
		padding: var(--space-4);
		border-radius: var(--radius-lg);
		background: var(--surface);
		border: 1px solid var(--line);
	}

	.card:has(.cover:focus-visible) {
		outline: 2px solid var(--focus);
		outline-offset: 2px;
	}

	.kind {
		display: flex;
		justify-content: space-between;
		gap: var(--space-2);
		font-size: var(--text-xs);
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
	}

	.kind-name {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	.pin {
		color: var(--text);
		font-weight: 600;
	}

	.title {
		font-family: var(--font-body);
		text-transform: none;
		letter-spacing: normal;
		font-size: var(--text-md);
		font-weight: 600;
		line-height: 1.3;
		overflow-wrap: anywhere;
	}

	/* On the block's own page the title is the page's: the detail title. */
	.block:not(.card) .title {
		font-family: var(--font-head);
		font-size: var(--text-2xl);
		font-weight: 700;
		letter-spacing: 0.02em;
		line-height: 1.05;
		text-transform: uppercase;
	}

	/* The whole card is the link; links inside stay clickable above it. */
	.cover {
		color: inherit;
		text-decoration: none;
	}

	.cover::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}

	.cover:focus-visible {
		outline: none;
	}

	.converted {
		display: block;
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--muted);
		text-align: inherit;
	}

	.value-row {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: var(--space-1) var(--space-3);
	}

	.big {
		font-size: var(--text-lg);
		font-weight: 700;
	}

	.values div {
		display: flex;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-1) 0;
	}

	.values div + div {
		border-top: 1px solid var(--line);
	}

	.values dd {
		font-weight: 700;
		text-align: right;
	}

	.table-wrap {
		overflow-x: auto;
	}

	table {
		border-collapse: collapse;
		width: 100%;
		font-size: var(--text-sm);
	}

	th,
	td {
		padding: var(--space-1) var(--space-2);
		text-align: left;
		vertical-align: top;
	}

	th:first-child,
	td:first-child {
		padding-left: 0;
	}

	thead th {
		color: var(--muted);
		font-weight: 500;
	}

	tbody th {
		font-weight: 500;
	}

	tbody td {
		font-weight: 700;
	}

	tbody tr + tr > * {
		border-top: 1px solid var(--line);
	}

	.steps {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		padding-left: 1.4em;
		line-height: 1.45;
	}

	/* A value from another block: in the text colour like every value (U11); a linked
	   one is underlined with dots so it still reads as a link. */
	.ref {
		font-weight: 700;
	}

	a.ref {
		position: relative;
		z-index: 1;
		color: inherit;
		text-decoration: underline dotted;
		text-underline-offset: 3px;
	}

	.missing {
		color: var(--muted);
	}

	.note {
		white-space: pre-wrap;
		line-height: 1.5;
		overflow-wrap: anywhere;
	}

	.clamp {
		display: -webkit-box;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.picture {
		display: block;
		width: 100%;
		border-radius: var(--radius-md);
		border: 1px solid var(--line);
		background: var(--bg);
	}

	.thumb {
		max-height: 220px;
		object-fit: contain;
	}

	.picture-link {
		display: block;
	}

	.open-page {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		padding: 0 var(--space-5);
		border-radius: var(--radius-sm);
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 600;
		text-decoration: none;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-1);
		list-style: none;
		padding: 0;
	}

	.tags li {
		padding: 2px var(--space-2);
		border-radius: 999px;
		border: 1px solid var(--line);
		font-size: var(--text-xs);
		color: var(--muted);
	}

	/* As tall as a button, without moving the line. */
	.source a {
		display: inline-block;
		padding-block: 12px;
		margin-block: -12px;
	}
</style>
