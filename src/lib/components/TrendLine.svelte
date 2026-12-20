<script lang="ts">
	/**
	 * A small trend line of readings over time, placed by date: battery
	 * voltage, tyre tread. Limits are dashed lines with their name and value.
	 * The caption says the same in words; a tap or hover reads out one point.
	 */
	import { nearestPoint, trendGeometry, type TrendLimit, type TrendPoint } from '../domain/trend';
	import { formatDate, formatNumber } from '../format';

	let {
		points,
		limits = [],
		label,
		unit,
		digits = 1,
		minSpan = 1
	}: {
		/** Oldest first. */
		points: TrendPoint[];
		limits?: TrendLimit[];
		/** "Voltage", "Tread" */
		label: string;
		unit: string;
		digits?: number;
		/** The smallest span of values shown, so a flat line sits in the middle. */
		minSpan?: number;
	} = $props();

	const HEIGHT = 72;
	let width = $state(320);
	let active = $state<number | undefined>();

	const value = (v: number) => `${formatNumber(v, digits)} ${unit}`;
	const box = $derived({
		width,
		height: HEIGHT,
		left: 6,
		right: limits.length ? 64 : 6,
		top: 8,
		bottom: 8,
		minSpan
	});
	const geometry = $derived(trendGeometry(points, limits, box));

	/** Limit labels pushed apart when their lines are close. */
	const limitLabels = $derived.by(() => {
		const sorted = [...geometry.limits].sort((a, b) => a.y - b.y);
		const ys = sorted.map((l) => l.y + 4);
		for (let i = 1; i < ys.length; i++) {
			const gap = ys[i] - ys[i - 1];
			if (gap < 13) {
				ys[i - 1] -= (13 - gap) / 2;
				ys[i] += (13 - gap) / 2;
			}
		}
		return sorted.map((l, i) => ({ ...l, labelY: ys[i] }));
	});

	const summary = $derived.by(() => {
		const first = points[0];
		const last = points.at(-1);
		if (!first || !last) return '';
		if (points.length === 1) return `${label} ${value(first.value)} on ${formatDate(first.date)}.`;
		return `${label} from ${value(first.value)} on ${formatDate(first.date)} to ${value(last.value)} on ${formatDate(last.date)}, ${points.length} readings.`;
	});

	const shown = $derived(active === undefined ? undefined : geometry.points[active]);

	function pick(event: PointerEvent) {
		const svg = event.currentTarget as SVGSVGElement;
		const x = event.clientX - svg.getBoundingClientRect().left;
		const nearest = nearestPoint(geometry.points, x);
		active = nearest ? geometry.points.indexOf(nearest) : undefined;
	}
</script>

{#if points.length}
	<figure class="trend">
		<div class="plot" bind:clientWidth={width}>
			<svg
				{width}
				height={HEIGHT}
				role="img"
				aria-label={summary}
				onpointermove={pick}
				onpointerdown={pick}
				onpointerleave={() => (active = undefined)}
			>
				{#each limitLabels as l (l.name)}
					<line class="limit" x1={box.left} x2={width - box.right} y1={l.y} y2={l.y} />
					<text class="limit-label" x={width - box.right + 6} y={l.labelY}>
						{l.name}
						{formatNumber(l.value, 1)}
					</text>
				{/each}
				{#if shown}
					<line
						class="cross"
						x1={shown.x}
						x2={shown.x}
						y1={box.top / 2}
						y2={HEIGHT - box.bottom / 2}
					/>
				{/if}
				{#if geometry.path}<path class="line" d={geometry.path} />{/if}
				{#each geometry.points as p, i (i)}
					<circle
						class="dot"
						class:active={i === active}
						cx={p.x}
						cy={p.y}
						r={i === active ? 5 : 4}
					>
						<title>{value(p.value)} · {formatDate(p.date)}</title>
					</circle>
				{/each}
			</svg>
			{#if shown}
				<span
					class="readout small"
					style:left="{Math.min(Math.max(shown.x, 56), width - 56)}px"
					style:top="{shown.y - 10}px"
				>
					<strong class="num">{value(shown.value)}</strong>
					{formatDate(shown.date)}
				</span>
			{/if}
		</div>
		<figcaption class="muted small">{summary}</figcaption>
	</figure>
{/if}

<style>
	.trend {
		margin: var(--space-2) 0 var(--space-1);
	}

	.plot {
		position: relative;
		width: 100%;
	}

	svg {
		display: block;
		overflow: visible;
		touch-action: pan-y;
	}

	.line {
		fill: none;
		stroke: var(--accent);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}

	.dot {
		fill: var(--accent);
		/* A ring in the colour behind the chart: set --trend-behind off a card. */
		stroke: var(--trend-behind, var(--surface));
		stroke-width: 2;
	}

	.limit {
		stroke: var(--muted);
		stroke-width: 1.5;
		stroke-dasharray: 6 4;
	}

	.limit-label {
		fill: var(--muted);
		font-size: var(--text-xs);
		font-family: var(--font-body);
	}

	.cross {
		stroke: var(--line);
		stroke-width: 1;
	}

	.readout {
		position: absolute;
		transform: translate(-50%, -100%);
		padding: 2px var(--space-2);
		border: 1px solid var(--line);
		border-radius: var(--radius-xs);
		background: var(--surface);
		color: var(--text);
		white-space: nowrap;
		pointer-events: none;
		z-index: 1;
	}

	figcaption {
		margin-top: var(--space-1);
	}
</style>
