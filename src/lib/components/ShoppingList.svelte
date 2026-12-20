<script lang="ts">
	/**
	 * What a job needs that may have to be bought: its parts and wishlist
	 * tools, with shop links and the known prices added up. Folded away
	 * until opened, so it works without scripts.
	 */
	import { shopName, type ShoppingList } from '../domain/parts';
	import { formatMoney } from '../format';

	let {
		list,
		currency,
		open = false
	}: { list: ShoppingList; currency: string; open?: boolean } = $props();

	const items = $derived([
		...list.parts.map((p) => ({
			id: p.id,
			name: p.name,
			detail: [p.quantity, p.partNumbers[0]].filter(Boolean).join('\u00a0· '),
			price: p.price,
			links: p.links
		})),
		...list.tools.map((t) => ({
			id: t.id,
			name: t.name,
			detail: 'Tool, on the wishlist',
			price: t.price,
			links: t.links
		}))
	]);
	const count = $derived(items.length);
	const money = (n: number) => formatMoney(n, currency);
</script>

{#if count}
	<details class="shopping" {open}>
		<summary>
			<span>To buy&nbsp;· {count}</span>
			{#if list.total > 0}<span class="num">{money(list.total)}</span>{/if}
		</summary>
		<ul>
			{#each items as item (item.id)}
				<li>
					<span class="what">
						<span>{item.name}</span>
						{#if item.detail}<span class="muted small num">{item.detail}</span>{/if}
						{#if item.links.length}
							<span class="shops small">
								{#each item.links as link, i (i)}
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- a shop's own address -->
									<a href={link} target="_blank" rel="noopener noreferrer">{shopName(link)}</a>
								{/each}
							</span>
						{/if}
					</span>
					<span class="num price" class:muted={item.price === undefined}>
						{item.price === undefined ? '–' : money(item.price)}
					</span>
				</li>
			{/each}
		</ul>
		<p class="total small">
			<span>
				Total{#if list.unpriced}&nbsp;<span class="muted">
						· {list.unpriced} without a price
					</span>{/if}
			</span>
			<b class="num">{money(list.total)}</b>
		</p>
	</details>
{/if}

<style>
	.shopping {
		border-top: 1px solid var(--line);
		padding-top: var(--space-2);
	}

	summary {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--space-3);
		min-height: var(--touch);
		cursor: pointer;
		font-size: var(--text-sm);
		font-weight: 600;
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: var(--space-3);
		padding: var(--space-2) 0;
		border-top: 1px solid var(--line);
	}

	.what {
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.shops {
		display: flex;
		flex-wrap: wrap;
		gap: 0 var(--space-3);
	}

	.shops a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		color: var(--accent-text);
	}

	.price {
		white-space: nowrap;
	}

	.total {
		display: flex;
		justify-content: space-between;
		gap: var(--space-3);
		margin: 0;
		padding-top: var(--space-2);
		border-top: 1px solid var(--line);
	}
</style>
