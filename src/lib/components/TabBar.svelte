<script lang="ts">
	/** badge: a count shown next to the label, e.g. overdue tasks. */
	type Tab = { href: string; label: string; badge?: number; badgeLabel?: string };

	let {
		tabs,
		current,
		label = 'Vehicle'
	}: { tabs: Tab[]; current: string; label?: string } = $props();
</script>

<nav class="tabbar" aria-label={label}>
	{#each tabs as tab (tab.href)}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths -->
		<a href={tab.href} aria-current={tab.href === current ? 'page' : undefined}>
			{tab.label}
			{#if tab.badge}
				<span class="badge num" aria-label={tab.badgeLabel ?? String(tab.badge)}>{tab.badge}</span>
			{/if}
		</a>
	{/each}
</nav>

<style>
	.tabbar {
		display: flex;
		justify-content: space-around;
		padding: 0 var(--space-2) env(safe-area-inset-bottom);
		background: var(--nav);
		border-top: 1px solid var(--line);
	}

	a {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 64px;
		color: var(--muted);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		text-decoration: none;
	}

	.badge {
		margin-left: 6px;
		min-width: 20px;
		padding: 1px 6px;
		border-radius: 10px;
		background: var(--overdue-chip);
		color: var(--overdue-ink);
		font-size: var(--text-xs);
		font-weight: 700;
		letter-spacing: 0;
		text-align: center;
	}

	a[aria-current='page'] {
		color: var(--accent-text);
		box-shadow: inset 0 3px 0 var(--accent);
	}
</style>
