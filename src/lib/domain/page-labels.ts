/**
 * Printed page numbers. A manual's "15.6" is rarely its PDF page 338, so a
 * document can carry ranges: PDF pages 9–44 are numbered 1.1, 1.2, …
 * Without them the app shows PDF page numbers.
 */

export interface PageLabelRange {
	fromPage: number;
	toPage: number;
	prefix: string;
	start: number;
}

/** The printed number of a PDF page, or the page number itself. */
export function pageLabel(page: number, labels: PageLabelRange[]): string {
	const range = labels.find((r) => page >= r.fromPage && page <= r.toPage);
	return range ? `${range.prefix}${range.start + page - range.fromPage}` : String(page);
}

/** "p. 15.6", plus the PDF page when it's different: "p. 15.6 (PDF 338)". */
export function pageText(page: number, labels: PageLabelRange[], withPdfPage = false): string {
	const label = pageLabel(page, labels);
	return withPdfPage && label !== String(page) ? `p. ${label} (PDF ${page})` : `p. ${label}`;
}

/**
 * The PDF page for what someone typed: a printed number ("15.6") first, then a
 * PDF page number ("338").
 */
export function findPage(
	text: string,
	labels: PageLabelRange[],
	pageCount: number
): number | undefined {
	const wanted = text.trim().replace(/^p\.?\s*/i, '');
	if (!wanted) return undefined;
	for (const r of labels) {
		if (!wanted.startsWith(r.prefix)) continue;
		const rest = wanted.slice(r.prefix.length);
		if (!/^\d+$/.test(rest)) continue;
		const page = r.fromPage + Number(rest) - r.start;
		if (page >= r.fromPage && page <= r.toPage && page <= pageCount) return page;
	}
	if (/^\d+$/.test(wanted)) {
		const page = Number(wanted);
		if (page >= 1 && page <= pageCount) return page;
	}
	return undefined;
}

/** Ranges as text, one per line: "9-44 = 1.1". */
export function formatLabelRanges(labels: PageLabelRange[]): string {
	return labels.map((r) => `${r.fromPage}-${r.toPage} = ${r.prefix}${r.start}`).join('\n');
}

/**
 * Reads ranges typed one per line as "9-44 = 1.1": PDF pages 9 to 44 are
 * numbered 1.1, 1.2, … The number at the end is where counting starts; what's
 * before it is kept as is.
 */
export function parseLabelRanges(
	text: string,
	pageCount: number
): { labels: PageLabelRange[]; error?: string } {
	const labels: PageLabelRange[] = [];
	const lines = text
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter(Boolean);
	if (lines.length > 500) return { labels, error: 'Use at most 500 ranges' };
	for (const [i, line] of lines.entries()) {
		const m = /^(\d+)\s*[-–—]\s*(\d+)\s*[=:]\s*(.*?)(\d+)$/.exec(line);
		if (!m) return { labels, error: `Line ${i + 1}: write it like “9-44 = 1.1”` };
		const [fromPage, toPage, prefix, start] = [Number(m[1]), Number(m[2]), m[3], Number(m[4])];
		if (fromPage < 1 || toPage < fromPage || toPage > pageCount)
			return { labels, error: `Line ${i + 1}: use PDF pages between 1 and ${pageCount}` };
		if (start > 100_000)
			return { labels, error: `Line ${i + 1}: start counting at 100000 or lower` };
		if (prefix.length > 20)
			return { labels, error: `Line ${i + 1}: the part before the number is too long` };
		if (labels.some((r) => fromPage <= r.toPage && toPage >= r.fromPage))
			return { labels, error: `Line ${i + 1}: overlaps another range` };
		labels.push({ fromPage, toPage, prefix, start });
	}
	return { labels: labels.sort((a, b) => a.fromPage - b.fromPage) };
}

/**
 * Ranges from the page labels some PDFs carry (one label per page). Runs of
 * "prefix + counting number" become ranges; labels that don't count are left out.
 */
export function rangesFromPdfLabels(labels: (string | null | undefined)[]): PageLabelRange[] {
	const ranges: PageLabelRange[] = [];
	labels.forEach((label, i) => {
		const page = i + 1;
		const m = label ? /^(.*?)(\d+)$/.exec(label) : null;
		if (!m || m[1].length > 20) return;
		const [prefix, n] = [m[1], Number(m[2])];
		const last = ranges[ranges.length - 1];
		if (
			last &&
			last.toPage === page - 1 &&
			last.prefix === prefix &&
			last.start + page - last.fromPage === n
		) {
			last.toPage = page;
		} else {
			ranges.push({ fromPage: page, toPage: page, prefix, start: n });
		}
	});
	// Ranges that only repeat the PDF page numbers add nothing.
	return ranges.filter((r) => !(r.prefix === '' && r.start === r.fromPage));
}
