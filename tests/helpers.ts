// Made-up test files only.

import type { Page } from '@playwright/test';

/** A small made-up PDF: `pages` letter-size pages, each saying "Made-up page N". */
export function madeUpPdf(pages: number, tag = ''): Buffer {
	const objects: string[] = [];
	const kids: string[] = [];
	objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
	objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
	for (let i = 0; i < pages; i++) {
		const page = 4 + i * 2;
		const content = page + 1;
		const text = `BT /F1 36 Tf 72 700 Td (Made-up page ${i + 1} ${tag}) Tj ET`;
		objects[page] =
			`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ` +
			`/Resources << /Font << /F1 3 0 R >> >> /Contents ${content} 0 R >>`;
		objects[content] = `<< /Length ${text.length} >>\nstream\n${text}\nendstream`;
		kids.push(`${page} 0 R`);
	}
	objects[2] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages} >>`;

	let out = '%PDF-1.4\n';
	const offsets: number[] = [];
	for (let n = 1; n < objects.length; n++) {
		offsets[n] = out.length;
		out += `${n} 0 obj\n${objects[n]}\nendobj\n`;
	}
	const xref = out.length;
	out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
	for (let n = 1; n < objects.length; n++)
		out += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
	out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
	return Buffer.from(out, 'latin1');
}

/** The short confirmation shown after a save (src/lib/components/Toast.svelte). */
export function toast(page: Page) {
	return page.locator('.toast');
}
