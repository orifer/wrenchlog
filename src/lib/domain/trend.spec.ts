import { describe, expect, it } from 'vitest';
import { nearestPoint, trendGeometry } from './trend';

// Made-up readings only.
const round = (n: number) => Math.round(n * 10) / 10;
const box = { width: 110, height: 60, left: 5, right: 5, top: 5, bottom: 5, minSpan: 1 };

describe('trend line', () => {
	it('places readings by date, not by their place in the list', () => {
		const g = trendGeometry(
			[
				{ date: '2027-01-01', value: 12.7 },
				{ date: '2027-01-11', value: 12.5 },
				{ date: '2027-04-11', value: 12.1 }
			],
			[],
			{ ...box, minSpan: 0.1 }
		);
		// 10 days of 100: a tenth of the way across, not half.
		expect(g.points.map((p) => p.x)).toEqual([5, 15, 105]);
		expect(g.points.map((p) => round(p.y))).toEqual([5, 21.7, 55]);
		expect(g.path).toBe('M5 5 L15 21.7 L105 55');
	});

	it('shows one reading as a dot in the middle, with no line', () => {
		const g = trendGeometry([{ date: '2027-01-01', value: 4 }], [], box);
		expect(g.points).toEqual([{ x: 55, y: 30, date: '2027-01-01', value: 4 }]);
		expect(g.path).toBe('');
	});

	it('keeps equal readings in the middle instead of dividing by nothing', () => {
		const g = trendGeometry(
			[
				{ date: '2027-01-01', value: 4 },
				{ date: '2027-02-01', value: 4 }
			],
			[],
			box
		);
		expect(g.points.map((p) => p.y)).toEqual([30, 30]);
	});

	it('stacks readings of one day on one spot, the later one read out', () => {
		const g = trendGeometry(
			[
				{ date: '2027-01-01', value: 12.6 },
				{ date: '2027-01-01', value: 12.2 }
			],
			[],
			box
		);
		expect(g.points.map((p) => p.x)).toEqual([55, 55]);
		expect(nearestPoint(g.points, 50)?.value).toBe(12.2);
	});

	it('keeps the limits in view', () => {
		const g = trendGeometry(
			[
				{ date: '2027-01-01', value: 12.8 },
				{ date: '2027-02-01', value: 12.6 }
			],
			[
				{ name: 'Low', value: 12.4 },
				{ name: 'Flat', value: 12.0 }
			],
			{ ...box, minSpan: 0.4 }
		);
		// 12.0 to 12.8 V across 50 px: the flat line at the bottom.
		expect(g.limits.map((l) => [l.name, round(l.y)])).toEqual([
			['Low', 30],
			['Flat', 55]
		]);
		expect(round(g.points[0].y)).toBe(5);
	});

	it('draws nothing without readings', () => {
		expect(trendGeometry([], [{ name: 'Low', value: 1 }], box)).toEqual({
			points: [],
			limits: [],
			path: ''
		});
	});
});
