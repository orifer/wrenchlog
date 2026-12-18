import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** A small made-up PDF: `pages` letter-size pages, each saying "Made-up page N". */
function madeUpPdf(pages: number, tag = ''): Buffer {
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

async function newVehicle(page: Page, project: string): Promise<string> {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Manuals ${project} ${Date.now().toString(36)}`);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return new URL(page.url()).pathname;
}

async function upload(page: Page, v: string, pdf: Buffer, pages: number) {
	await page.goto(`${v}/documents`);
	await page.getByLabel('PDF file').setInputFiles({
		name: 'made-up-manual.pdf',
		mimeType: 'application/pdf',
		buffer: pdf
	});
	await expect(page.getByText(`${pages} pages`)).toBeVisible();
}

type Exported = { formatVersion: number; documents: { id: string; data: string }[] };

const sheet = (page: Page) => page.locator('canvas');

test('manuals: upload, read, printed page numbers, bookmarks, delete', async ({ page }, info) => {
	const v = await newVehicle(page, info.project.name);
	const pdf = madeUpPdf(6, info.project.name);

	// The add-block screen points to uploading a manual first.
	await page.goto(`${v}/notebook/new`);
	await page.getByRole('link', { name: /Upload a manual first/ }).click();
	await expect(page).toHaveURL(`${v}/documents`);

	// Upload: the page count is read in the browser; the file name is the default title.
	await upload(page, v, pdf, 6);
	await expect(page.getByLabel('Title')).toHaveValue('made-up-manual');
	await page.getByLabel('Title').fill('Workshop manual');
	await page.getByRole('button', { name: 'Upload' }).click();
	await expect(page).toHaveURL(/\/documents\/[^/]+\/edit\?new=1$/);
	const id = new URL(page.url()).pathname.split('/')[4];

	// Printed page numbers: PDF pages 3 to 6 are 1.1 to 1.4.
	await page.getByLabel('Printed page numbers (optional)').fill('3-9 = 1.1');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('Line 1: use PDF pages between 1 and 6')).toBeVisible();
	await page.getByLabel('Printed page numbers (optional)').fill('3-6 = 1.1');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('Saved')).toBeVisible();

	// The same PDF again is refused.
	await upload(page, v, pdf, 6);
	await page.getByRole('button', { name: 'Upload' }).click();
	await expect(page.getByText(/already here/)).toBeVisible();

	// The file is served in pieces, for the viewer to fetch only what it needs.
	const part = await page.request.get(`${v}/documents/${id}/file`, {
		headers: { range: 'bytes=0-7' }
	});
	expect(part.status()).toBe(206);
	expect(await part.text()).toBe('%PDF-1.4');
	expect(part.headers()['content-range']).toBe(`bytes 0-7/${pdf.length}`);

	// Viewer: go to a printed page, then turn pages.
	await page.goto(`${v}/documents/${id}`);
	await expect(sheet(page)).toHaveAttribute('aria-label', 'Page 1 of 6');
	await page.getByLabel('Go to page').fill('1.2');
	await page.getByLabel('Go to page').press('Enter');
	await expect(sheet(page)).toHaveAttribute('aria-label', 'Page 4 of 6');
	await expect(page).toHaveURL(/\?page=4$/);
	await page.getByRole('button', { name: 'Next page' }).click();
	await expect(sheet(page)).toHaveAttribute('aria-label', 'Page 5 of 6');
	await page.getByRole('button', { name: 'Previous page' }).click();
	await page.getByLabel('Go to page').fill('40');
	await page.getByLabel('Go to page').press('Enter');
	await expect(page.getByText('No such page')).toBeVisible();

	// Bookmark the page in the notebook; the block opens the viewer at it.
	await page.getByRole('link', { name: 'Add to notebook' }).click();
	await expect(page.getByText('From Workshop manual, p. 1.2')).toBeVisible();
	await page.getByRole('link', { name: /Bookmark this page/ }).click();
	await expect(page).toHaveURL(/\/notebook\/new\/manualPage\?document=.+&page=4$/);
	await expect(page.getByLabel('Page', { exact: true })).toHaveValue('1.2');
	await page.getByLabel('Title (optional)').fill('Brake bleeding');
	await page.getByRole('button', { name: 'Save' }).click();
	// Back at the page, to add more from it.
	await expect(page).toHaveURL(new RegExp(`/documents/${id}\\?page=4$`));
	await expect(page.getByRole('status')).toContainText('Added: Brake bleeding');

	// A value typed from the page keeps it as its source.
	await page.getByRole('link', { name: 'Add to notebook' }).click();
	await page.getByRole('link', { name: /^Value/ }).click();
	await expect(page.getByText('From Workshop manual, p. 1.2')).toBeVisible();
	await page.getByLabel('Title').fill('Bleed nipple');
	await page.getByLabel('Value', { exact: true }).fill('6');
	await page.getByLabel('Unit (optional)').fill('Nm');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('status')).toContainText('Added: Bleed nipple');
	await page.getByRole('status').getByRole('link', { name: 'View' }).click();
	await expect(page.getByRole('link', { name: 'Workshop manual, p. 1.2' })).toBeVisible();

	// The Notebook tab lists the manual.
	await page.goto(`${v}/notebook`);
	await expect(
		page.getByRole('navigation', { name: 'Manuals' }).getByRole('link', { name: /Workshop manual/ })
	).toBeVisible();
	await page
		.getByRole('link', { name: /Brake bleeding/ })
		.first()
		.click();
	await expect(page).toHaveURL(new RegExp(`/documents/${id}\\?page=4&block=`));
	await expect(sheet(page)).toHaveAttribute('aria-label', 'Page 4 of 6');
	await expect(page.getByText('Brake bleeding')).toBeVisible();

	// Delete the document: the bookmark stays and says the manual is gone.
	await page.goto(`${v}/documents/${id}/edit`);
	page.once('dialog', (d) => d.accept());
	await page.getByRole('button', { name: 'Delete document' }).click();
	await expect(page).toHaveURL(`${v}/documents`);
	await page.goto(`${v}/notebook`);
	await page
		.getByRole('link', { name: /Brake bleeding/ })
		.first()
		.click();
	await expect(page.getByText(/isn't in this app any more/)).toBeVisible();
});

test('crop part of a manual page into an image block', async ({ page }, info) => {
	const v = await newVehicle(page, info.project.name);
	await upload(page, v, madeUpPdf(3, `crop ${info.project.name}`), 3);
	await page.getByRole('button', { name: 'Upload' }).click();
	await expect(page).toHaveURL(/\/edit\?new=1$/);
	const id = new URL(page.url()).pathname.split('/')[4];

	await page.goto(`${v}/documents/${id}?page=2`);
	await page.getByRole('link', { name: 'Add to notebook' }).click();
	await page.getByRole('link', { name: /Crop part of the page/ }).click();
	await expect(page).toHaveURL(new RegExp(`/documents/${id}/crop\\?document=${id}&page=2$`));

	// Drag the corners to the top half of the page.
	const area = page.locator('.area');
	await expect(area).toBeVisible();
	const r = (await area.boundingBox())!;
	const drag = async (handle: string, x: number, y: number) => {
		const h = (await page.locator(`.handle.${handle}`).boundingBox())!;
		await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
		await page.mouse.down();
		await page.mouse.move(r.x + r.width * x, r.y + r.height * y, { steps: 5 });
		await page.mouse.up();
	};
	await drag('se', 0.9, 0.5);
	await drag('nw', 0.1, 0.05);
	const b = (await page.getByTestId('crop-box').boundingBox())!;
	expect(b.width / r.width).toBeCloseTo(0.8, 1);
	expect(b.height / r.height).toBeCloseTo(0.45, 1);

	await page.getByRole('button', { name: 'Use this part' }).click();
	await expect(page.getByText(/Ready to save/)).toBeVisible();
	const preview = page.getByRole('main').locator('img.preview');
	// About 2000 px wide (the longest side), and wider than tall.
	const size = await preview.evaluate((img: HTMLImageElement) => [
		img.naturalWidth,
		img.naturalHeight
	]);
	expect(size[0]).toBeGreaterThan(1500);
	expect(size[0]).toBeGreaterThan(size[1]);
	await page.getByLabel('Caption (optional)').fill('Top of page 2');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(new RegExp(`/documents/${id}\\?page=2$`));
	await expect(page.getByRole('status')).toContainText('Added');
	await page.getByRole('status').getByRole('link', { name: 'View' }).click();
	await expect(page.getByRole('heading', { name: 'Top of page 2' })).toBeVisible();
	await expect(page.getByRole('link', { name: /p\. 2/ })).toBeVisible();
});

test('manuals travel in the export unless left out', async ({ page }, info) => {
	const v = await newVehicle(page, info.project.name);
	const pdf = madeUpPdf(2, `export ${info.project.name}`);
	await upload(page, v, pdf, 2);
	await page.getByRole('button', { name: 'Upload' }).click();
	await expect(page).toHaveURL(/\/edit\?new=1$/);

	const full = (await (await page.request.get(`${v}/export`)).json()) as Exported;
	expect(full.formatVersion).toBe(3);
	expect(full.documents).toHaveLength(1);
	expect(Buffer.from(full.documents[0].data, 'base64').equals(pdf)).toBe(true);
	const small = (await (await page.request.get(`${v}/export?documents=0`)).json()) as Exported;
	expect(small.documents).toEqual([]);

	// Importing brings the PDF back.
	await page.goto('/garage/new');
	await page.getByLabel('Wrenchlog file', { exact: true }).setInputFiles({
		name: 'v.wrenchlog.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(full))
	});
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const copy = new URL(page.url()).pathname;
	expect(copy).not.toBe(v);
	await page.goto(`${copy}/documents`);
	await page
		.getByRole('link', { name: /made-up-manual/ })
		.first()
		.click();
	await expect(sheet(page)).toHaveAttribute('aria-label', 'Page 1 of 2');
});

test('PDF.js decoders for scanned pages are served by the app', async ({ request }) => {
	const { version } = JSON.parse(readFileSync('node_modules/pdfjs-dist/package.json', 'utf8')) as {
		version: string;
	};
	for (const file of ['wasm/jbig2.wasm', 'wasm/openjpeg.wasm', 'standard_fonts/FoxitFixed.pfb']) {
		const res = await request.get(`/_app/immutable/pdfjs-${version}/${file}`);
		expect(res.status(), file).toBe(200);
	}
});
