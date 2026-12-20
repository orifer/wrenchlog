import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { madeUpPdf } from './helpers';

// Made-up files only: generated PDFs and a 1×1 PNG.
const TINY_PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
	'base64'
);

async function newVehicle(page: Page, name: string): Promise<string> {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(name);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return new URL(page.url()).pathname;
}

/** The edit page of the only service on the history tab. */
async function openService(page: Page, v: string, title: string) {
	await page.goto(`${v}/history`);
	await page.getByRole('link', { name: new RegExp(title) }).click();
	await expect(page.getByRole('heading', { name: 'Edit service' })).toBeVisible();
}

test('receipts and photos on a service: add, open, remove, export, report, delete', async ({
	page
}, info) => {
	const name = `Receipts ${info.project.name} ${Date.now().toString(36)}`;
	const v = await newVehicle(page, name);
	const invoice = madeUpPdf(1, 'invoice');

	// A refused save asks for the files again: the browser can't keep them.
	await page.goto(`${v}/log`);
	const files = page.getByLabel('Add receipts, invoices or photos');
	await files.setInputFiles([
		{ name: 'invoice.pdf', mimeType: 'application/pdf', buffer: invoice }
	]);
	await page.getByRole('button', { name: /^Save/ }).click();
	await expect(page.getByText('Choose the files again')).toBeVisible();

	// A PDF and a photo on a new service.
	await page.getByLabel('Title').fill('Chain clean');
	await page.getByLabel('Add receipts, invoices or photos').setInputFiles([
		{ name: 'invoice.pdf', mimeType: 'application/pdf', buffer: invoice },
		{ name: 'bill.png', mimeType: 'image/png', buffer: TINY_PNG }
	]);
	await expect(page.getByText(/Ready to save: 2 files/)).toBeVisible();
	await page.getByRole('button', { name: /^Save/ }).click();
	await expect(page).toHaveURL(new RegExp(`${v}$`));

	await page.goto(`${v}/history`);
	await expect(page.getByText('2 files')).toBeVisible();
	await openService(page, v, 'Chain clean');
	const pdfLink = page.getByRole('link', { name: /invoice\.pdf/ });
	await expect(pdfLink).toBeVisible();
	const pdfUrl = (await pdfLink.getAttribute('href'))!;
	const pdf = await page.request.get(pdfUrl);
	expect(pdf.headers()['content-type']).toBe('application/pdf');
	expect(pdf.headers()['content-disposition']).toMatch(/^inline; filename="invoice\.pdf"/);
	expect((await pdf.body()).equals(invoice)).toBe(true);
	const pngUrl = (await page.getByRole('link', { name: /bill\.png/ }).getAttribute('href'))!;
	expect((await page.request.get(pngUrl)).headers()['content-security-policy']).toContain(
		'sandbox'
	);
	// The rows are as easy to tap as the rest of the job card.
	for (const target of [pdfLink, page.locator('label', { hasText: 'Remove' }).first()]) {
		expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
	}

	// Remove the photo and add another PDF.
	await page.locator('li', { hasText: 'bill.png' }).getByLabel('Remove').check();
	await page
		.getByLabel('Add more')
		.setInputFiles([
			{ name: 'parts.pdf', mimeType: 'application/pdf', buffer: madeUpPdf(1, 'parts') }
		]);
	await page.getByRole('button', { name: /^Save/ }).click();
	await expect(page).toHaveURL(new RegExp(`${v}/history$`));
	expect((await page.request.get(pngUrl)).status()).toBe(404);
	await openService(page, v, 'Chain clean');
	await expect(page.getByRole('link', { name: /parts\.pdf/ })).toBeVisible();
	await expect(page.getByRole('link', { name: /bill\.png/ })).toHaveCount(0);

	// The buyer's report names them.
	const report = await page.request.get(`${v}/report/document`);
	expect(await report.text()).toContain('Receipts and photos: invoice.pdf, parts.pdf');

	// The Wrenchlog file carries them; importing it brings them back.
	await page.goto(`${v}/more`);
	await page.getByRole('link', { name: /Export vehicle/ }).click();
	const downloading = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Download the Wrenchlog file' }).click();
	const path = await (await downloading).path();
	const exported = JSON.parse(await readFile(path, 'utf8')) as {
		formatVersion: number;
		attachments: { id: string; data: string }[];
	};
	expect(exported.formatVersion).toBe(4);
	expect(exported.attachments).toHaveLength(2);
	await page.goto('/garage/new');
	await page.getByLabel('Wrenchlog file', { exact: true }).setInputFiles(path);
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const copy = new URL(page.url()).pathname;
	expect(copy).not.toBe(v);
	await openService(page, copy, 'Chain clean');
	const copied = await page.request.get(
		(await page.getByRole('link', { name: /invoice\.pdf/ }).getAttribute('href'))!
	);
	expect((await copied.body()).equals(invoice)).toBe(true);

	// Deleting the service deletes its files.
	await openService(page, v, 'Chain clean');
	page.once('dialog', (d) => d.accept());
	await page.getByRole('button', { name: /Delete/ }).click();
	await expect(page).toHaveURL(new RegExp(`${v}/history$`));
	expect((await page.request.get(pdfUrl)).status()).toBe(404);
});

test('a file that is neither a photo nor a PDF is refused', async ({ page }, info) => {
	const v = await newVehicle(page, `Refused ${info.project.name} ${Date.now().toString(36)}`);
	await page.goto(`${v}/log`);
	await page.getByLabel('Title').fill('Wash');
	await page.getByLabel('Add receipts, invoices or photos').setInputFiles({
		name: 'page.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.from('<html><script>alert(1)</script></html>')
	});
	await page.getByRole('button', { name: /^Save/ }).click();
	await expect(page.getByText(/“page\.pdf” isn't a photo or a PDF/)).toBeVisible();
	await page.goto(`${v}/history`);
	await expect(page.getByText('Wash')).toHaveCount(0);
});
