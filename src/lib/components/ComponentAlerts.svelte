<script lang="ts">
	import { resolve } from '$app/paths';
	import type { ComponentAlert } from '../domain/components';

	/** Old tyres and low batteries, under the road on Status. */
	let { slug, alerts }: { slug: string; alerts: ComponentAlert[] } = $props();

	const href = $derived(resolve('/v/[slug]/tyres', { slug }));
</script>

{#if alerts.length}
	<section class="alerts" aria-labelledby="components-title">
		<h2 id="components-title">Tyres & battery&nbsp;· {alerts.length}</h2>
		<ul>
			{#each alerts as alert (alert.id)}
				<li>
					<a class="alert {alert.level}" {href}>
						<b>{alert.title}</b>
						<span class="small">{alert.advice}</span>
					</a>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.alerts {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	h2 {
		font-size: var(--text-lg);
		letter-spacing: 0.05em;
	}

	ul {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.alert {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-height: var(--touch);
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-md);
		border: 1px solid;
		text-decoration: none;
	}

	.alert.soon {
		background: var(--soon-bg);
		border-color: var(--soon-line);
		color: var(--soon-ink);
	}

	.alert.overdue {
		background: var(--overdue-bg);
		border-color: var(--overdue-line);
		color: var(--overdue-ink);
	}
</style>
