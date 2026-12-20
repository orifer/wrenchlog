<script lang="ts">
	import {
		AppFooter,
		Button,
		Card,
		Icon,
		SectionLabel,
		SegmentedControl,
		StatusTag,
		TabBar,
		TextField
	} from '#lib';
	import { THEME_COOKIE, type Theme } from '#lib/theme.js';
	import { resolve } from '$app/paths';
	import { untrack } from 'svelte';
	import type { PageProps } from './$types';

	// Made-up example data only.
	let { data }: PageProps = $props();

	// The real setting arrives with app settings in M1; this page only previews it.
	let theme = $state<Theme>(untrack(() => data.theme));
	let view = $state<'road' | 'systems'>('road');
	let km = $state('12450');

	$effect(() => {
		document.documentElement.dataset.theme = theme;
		document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
	});
</script>

<svelte:head>
	<title>Design components · Wrenchlog</title>
</svelte:head>

<div class="page">
	<header class="top">
		<div>
			<h1>Design components</h1>
			<p class="muted">Base components in both themes. Example data is made up.</p>
		</div>
		<SegmentedControl
			label="Theme"
			bind:value={theme}
			options={[
				{ value: 'light', label: 'Light' },
				{ value: 'dark', label: 'Dark' },
				{ value: 'auto', label: 'Auto' }
			]}
		/>
	</header>

	<section class="group" aria-labelledby="status-heading">
		<SectionLabel><span id="status-heading">Status</span></SectionLabel>
		<div class="row">
			<StatusTag status="overdue" />
			<StatusTag status="soon" />
			<StatusTag status="ok" />
			<StatusTag status="overdue">Overdue by <span class="num">834 km</span></StatusTag>
		</div>
		<Card tone="overdue" element="section">
			<h2>Behind you · 2</h2>
			<p>
				Brake fluid <span class="num">+2 mo</span> · Air filter <span class="num">+834 km</span>
			</p>
		</Card>
		<Card tone="soon">
			<p class="eyebrow">Due soon · bundle of 2</p>
			<p>Engine oil + filter <span class="num">310 km</span></p>
			<p>Chain — lubricate <span class="num">180 km</span></p>
		</Card>
		<Card>
			<div class="spread">
				<span>Coolant — renew</span><span class="num muted">Jun 2028</span>
			</div>
		</Card>
	</section>

	<section class="group" aria-labelledby="actions-heading">
		<SectionLabel><span id="actions-heading">Actions</span></SectionLabel>
		<Button variant="primary" block><Icon name="wrench" /> Log service</Button>
		<!-- How a main button looks while its form is sent. -->
		<Button variant="primary" block data-busy="">Save</Button>
		<div class="row">
			<Button>Update km</Button>
			<Button variant="quiet">Cancel</Button>
			<Button variant="quiet" disabled>Disabled</Button>
		</div>
		<Button variant="secondary" block>Save and add another</Button>
		<div class="row">
			<Button small>+ Fit a battery</Button>
		</div>
		<div class="row icons" aria-label="Icons">
			{#each ['value', 'table', 'steps', 'note', 'checklist', 'link', 'manual', 'image', 'wrench', 'pin', 'more', 'bookmark-plus', 'sliders'] as const as name (name)}
				<Icon {name} size={22} />
			{/each}
		</div>
	</section>

	<section class="group" aria-labelledby="inputs-heading">
		<SectionLabel><span id="inputs-heading">Inputs</span></SectionLabel>
		<SegmentedControl
			label="Dashboard view"
			bind:value={view}
			options={[
				{ value: 'road', label: 'Road ahead' },
				{ value: 'systems', label: 'Systems' }
			]}
		/>
		<TextField
			label="Odometer"
			unit="km"
			inputmode="numeric"
			bind:value={km}
			hint="Last reading 12,210 km"
		/>
		<TextField label="Task name" value="" error="Give the task a name" />
		<label class="check">
			<input type="checkbox" checked />
			Yes, 12,450 km is right
		</label>
		<select aria-label="Group">
			<option>Engine</option>
			<option>Brakes</option>
		</select>
		<input type="file" aria-label="Receipt" />
		<p class="notice small">
			<span class="notice-label">Manual not uploaded</span>
			A neutral notice informs; red and blue are kept for overdue and due soon.
		</p>
	</section>

	<section class="group" aria-labelledby="type-heading">
		<SectionLabel><span id="type-heading">Type</span></SectionLabel>
		<h2>Screen title</h2>
		<p class="caption">Card caption</p>
		<p class="detail-title">Detail title</p>
		<p class="label">Section label</p>
		<p>Body text in Inter, for descriptions and notes.</p>
		<p class="num">12,450 km · 25 Nm · 2.5 bar · 14 Mar 2027</p>
	</section>

	<TabBar
		current={resolve('/design')}
		tabs={[
			{ href: resolve('/design'), label: 'Status' },
			{ href: resolve('/design#history'), label: 'History' },
			{ href: resolve('/design#notebook'), label: 'Notebook' },
			{ href: resolve('/design#more'), label: 'More' }
		]}
	/>

	<AppFooter />
</div>

<style>
	.check {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: var(--touch);
	}

	.page {
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		max-width: var(--content-max);
		margin: 0 auto;
		padding: var(--space-6) var(--space-5);
	}

	.top {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.group {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
	}

	.spread {
		display: flex;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.eyebrow {
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
</style>
