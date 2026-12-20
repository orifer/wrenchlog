/**
 * A small trend line of readings over time: battery voltage, tyre tread.
 * Points sit by date, not by their place in the list, so a gap of months
 * looks like one.
 */

import { daysBetween } from './dates.js';

export interface TrendPoint {
	date: string;
	value: number;
}

export interface TrendLimit {
	/** "Low", "Flat" */
	name: string;
	value: number;
}

export interface TrendBox {
	width: number;
	height: number;
	/** Room around the plot: for the dots, and on the right for the labels. */
	left: number;
	right: number;
	top: number;
	bottom: number;
	/** The smallest span of values the plot shows, so equal readings sit in the middle. */
	minSpan: number;
}

export interface TrendGeometry {
	points: { x: number; y: number; date: string; value: number }[];
	limits: { y: number; name: string; value: number }[];
	/** The SVG path through the points, or '' for a single one. */
	path: string;
}

/** Where each reading and limit goes in a box. Points must be oldest first. */
export function trendGeometry(
	points: TrendPoint[],
	limits: TrendLimit[],
	box: TrendBox
): TrendGeometry {
	if (!points.length) return { points: [], limits: [], path: '' };
	const values = [...points.map((p) => p.value), ...limits.map((l) => l.value)];
	let lo = Math.min(...values);
	let hi = Math.max(...values);
	if (hi - lo < box.minSpan) {
		const mid = (hi + lo) / 2;
		lo = mid - box.minSpan / 2;
		hi = mid + box.minSpan / 2;
	}
	const first = points[0].date;
	const days = daysBetween(first, points.at(-1)!.date);
	const plotW = box.width - box.left - box.right;
	const plotH = box.height - box.top - box.bottom;
	// One day (or several readings on it) sits in the middle.
	const x = (date: string) =>
		box.left + (days > 0 ? (daysBetween(first, date) / days) * plotW : plotW / 2);
	const y = (value: number) => box.top + ((hi - value) / (hi - lo)) * plotH;
	const placed = points.map((p) => ({ x: x(p.date), y: y(p.value), date: p.date, value: p.value }));
	return {
		points: placed,
		limits: limits.map((l) => ({ y: y(l.value), name: l.name, value: l.value })),
		path:
			placed.length > 1
				? placed.map((p, i) => `${i ? 'L' : 'M'}${round(p.x)} ${round(p.y)}`).join(' ')
				: ''
	};
}

/** The point nearest a horizontal position, for the hover readout; the later of two on one day. */
export function nearestPoint<T extends { x: number }>(points: T[], x: number): T | undefined {
	let best: T | undefined;
	for (const p of points) if (!best || Math.abs(p.x - x) <= Math.abs(best.x - x)) best = p;
	return best;
}

const round = (n: number) => Math.round(n * 10) / 10;
