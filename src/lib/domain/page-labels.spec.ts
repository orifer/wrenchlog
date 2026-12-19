import { describe, expect, it } from 'vitest';
import {
	findPage,
	formatLabelRanges,
	pageLabel,
	pageText,
	parseLabelRanges,
	rangesFromPdfLabels,
	type PageLabelRange
} from './page-labels';

const labels: PageLabelRange[] = [
	{ fromPage: 3, toPage: 5, prefix: '1.', start: 1 },
	{ fromPage: 6, toPage: 8, prefix: '2.', start: 1 }
];

describe('page labels', () => {
	it('gives the printed number, or the PDF page outside the ranges', () => {
		expect(pageLabel(4, labels)).toBe('1.2');
		expect(pageLabel(6, labels)).toBe('2.1');
		expect(pageLabel(1, labels)).toBe('1');
		expect(pageText(4, labels)).toBe('p. 1.2');
		expect(pageText(4, labels, true)).toBe('p. 1.2 (PDF 4)');
	});

	it('finds a page by printed number first, then by PDF page', () => {
		expect(findPage('2.3', labels, 10)).toBe(8);
		expect(findPage('p. 1.1', labels, 10)).toBe(3);
		expect(findPage('9', labels, 10)).toBe(9);
		expect(findPage('11', labels, 10)).toBeUndefined();
		expect(findPage('nope', labels, 10)).toBeUndefined();
	});

	it('writes ranges as text and reads them back', () => {
		const text = formatLabelRanges(labels);
		expect(parseLabelRanges(text, 10)).toEqual({ labels });
		expect(parseLabelRanges('', 10)).toEqual({ labels: [] });
	});

	it('explains bad ranges', () => {
		expect(parseLabelRanges('3 to 5', 10).error).toBeTruthy();
		expect(parseLabelRanges('3-50 = 1', 10).error).toBeTruthy();
		expect(parseLabelRanges('3-5 = 1\n4-6 = 2.1', 10).error).toBeTruthy();
	});

	it('turns PDF labels into ranges, skipping plain page numbers', () => {
		const pdf = ['Cover', 'ii', '1.1', '1.2', '1.3', '2.1', '2.2', '2.3'];
		expect(rangesFromPdfLabels(pdf)).toEqual(labels);
		expect(rangesFromPdfLabels(['1', '2', '3'])).toEqual([]);
	});
});

describe('page label limits', () => {
	it('refuses a start beyond 100000 and more than 500 ranges', () => {
		expect(parseLabelRanges('1-5 = 999999', 10).error).toMatch(/100000/);
		const many = Array.from({ length: 501 }, (_, i) => `${i + 1}-${i + 1} = ${i + 1}`).join('\n');
		expect(parseLabelRanges(many, 600).error).toMatch(/500 ranges/);
	});
});
