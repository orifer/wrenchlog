import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

// Made-up pictures only: drawn in the browser or a 1×1 PNG.
const TINY_PNG = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
	'base64'
);

async function newVehicle(page: Page, project: string): Promise<string> {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Pictures ${project} ${Date.now().toString(36)}`);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return new URL(page.url()).pathname;
}

/** A 3000×1500 drawing, as PNG bytes. */
async function bigDrawing(page: Page): Promise<Buffer> {
	const data = await page.evaluate(() => {
		const c = document.createElement('canvas');
		c.width = 3000;
		c.height = 1500;
		const x = c.getContext('2d')!;
		x.fillStyle = '#3a6';
		x.fillRect(0, 0, 3000, 1500);
		x.fillStyle = '#fff';
		x.fillRect(500, 300, 2000, 900);
		return c.toDataURL('image/png').split(',')[1];
	});
	return Buffer.from(data, 'base64');
}

const naturalWidth = (page: Page) =>
	page
		.getByRole('main')
		.getByRole('img')
		.evaluate((img: HTMLImageElement) => img.naturalWidth);

test('image blocks: upload made smaller, replace, carry in the export, delete', async ({
	page
}, info) => {
	const v = await newVehicle(page, info.project.name);

	// Upload: a large drawing is made smaller in the browser before it's sent.
	await page.goto(`${v}/notebook/new`);
	await page.getByRole('link', { name: /^Image/ }).click();
	await page.getByLabel('Picture').setInputFiles({
		name: 'drawing.png',
		mimeType: 'image/png',
		buffer: await bigDrawing(page)
	});
	await expect(page.getByText(/Ready to save/)).toBeVisible();
	await page.getByLabel('Caption (optional)').fill('Fuse box layout');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('heading', { name: 'Fuse box layout' })).toBeVisible();
	await expect.poll(() => naturalWidth(page)).toBe(2000);
	const firstSrc = await page.getByRole('main').getByRole('img').getAttribute('src');
	const first = await page.request.get(firstSrc!);
	expect(first.headers()['content-type']).toBe('image/jpeg');

	// It shows on the notebook tab and is found by its caption.
	await page.goto(`${v}/notebook?q=fuse`);
	await expect(page.getByRole('img', { name: 'Fuse box layout' })).toBeVisible();

	// Replace it: the old picture is gone.
	await page
		.getByRole('link', { name: /Fuse box layout/ })
		.first()
		.click();
	await page.getByRole('link', { name: 'Edit' }).click();
	await page.getByLabel('Replace the picture (optional)').setInputFiles({
		name: 'tiny.png',
		mimeType: 'image/png',
		buffer: TINY_PNG
	});
	await page.getByRole('button', { name: 'Save' }).click();
	await expect.poll(() => naturalWidth(page)).toBe(1);
	expect((await page.request.get(firstSrc!)).status()).toBe(404);
	const blockUrl = page.url();

	// Editing without choosing a picture keeps it.
	await page.getByRole('link', { name: 'Edit' }).click();
	await page.getByLabel('Caption (optional)').fill('Fuse box, under the seat');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('heading', { name: 'Fuse box, under the seat' })).toBeVisible();
	await expect.poll(() => naturalWidth(page)).toBe(1);

	// The export carries the picture; importing it brings it back.
	await page.goto(`${v}/more`);
	await page.getByRole('link', { name: /Export vehicle/ }).click();
	const downloading = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Download the Wrenchlog file' }).click();
	const path = await (await downloading).path();
	const exported = JSON.parse(await readFile(path, 'utf8')) as {
		formatVersion: number;
		images: { data: string }[];
	};
	expect(exported.formatVersion).toBe(4);
	expect(exported.images).toHaveLength(1);
	await page.goto('/garage/new');
	await page.getByLabel('Wrenchlog file', { exact: true }).setInputFiles(path);
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	await page.goto(`${new URL(page.url()).pathname}/notebook`);
	const copy = page.getByRole('img', { name: 'Fuse box, under the seat' });
	await expect(copy).toBeVisible();
	await expect.poll(() => copy.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1);

	// Deleting the block deletes the picture.
	await page.goto(blockUrl);
	const src = await page.getByRole('main').getByRole('img').getAttribute('src');
	page.once('dialog', (d) => d.accept());
	await page.getByLabel('More actions').click();
	await page.getByRole('button', { name: 'Delete block' }).click();
	await expect(page).toHaveURL(new RegExp(`${v}/notebook$`));
	expect((await page.request.get(src!)).status()).toBe(404);
});

test('a file that is not a picture is refused', async ({ page }, info) => {
	const v = await newVehicle(page, info.project.name);
	await page.goto(`${v}/notebook/new/image`);
	await page.getByLabel('Picture').setInputFiles({
		name: 'not-a-picture.png',
		mimeType: 'image/png',
		buffer: Buffer.from('<svg onload="alert(1)"></svg>')
	});
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('Use a JPEG, PNG or WebP picture')).toBeVisible();
});
