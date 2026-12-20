import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

// Made-up data only. Phone and desktop run at once, so names are unique and
// slugs are never assumed.

test('export a vehicle and import it again as a new one', async ({ page }, info) => {
	const name = `Swap ${info.project.name} ${Date.now().toString(36)}`;
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(name);
	await page.getByLabel('Odometer now').fill('7,000');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const original = new URL(page.url()).pathname;

	await page.goto(`${original}/tasks/new`);
	await page.getByLabel('Name').fill('Oil – renew');
	await page.getByLabel('Every', { exact: true }).fill('6000');
	await page.locator('input[name=baselineKm]').fill('5000');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).toHaveURL(/\/tasks$/);

	await page.goto(`${original}/more`);
	await page.getByRole('link', { name: /Export vehicle/ }).click();
	const downloading = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Download the Wrenchlog file' }).click();
	const download = await downloading;
	expect(download.suggestedFilename()).toMatch(/\.wrenchlog\.json$/);
	const path = await download.path();
	const content = JSON.parse(await readFile(path, 'utf8')) as {
		format: string;
		formatVersion: number;
		vehicle: { vehicle: { name: string } };
	};
	expect(content).toMatchObject({ format: 'wrenchlog-vehicle', formatVersion: 4 });
	expect(content.vehicle.vehicle.name).toBe(name);

	await page.goto('/garage/new');
	await page.getByLabel('Wrenchlog file', { exact: true }).setInputFiles(path);
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const copy = new URL(page.url()).pathname;
	expect(copy).not.toBe(original);
	await expect(page.getByRole('banner')).toContainText('7,000 km');
	await page.goto(`${copy}/tasks`);
	await expect(page.getByRole('link', { name: /Oil – renew/ })).toBeVisible();
});

test('a file that is not a Wrenchlog file is refused', async ({ page }) => {
	await page.goto('/garage/new');
	await page.getByLabel('Wrenchlog file', { exact: true }).setInputFiles({
		name: 'notes.json',
		mimeType: 'application/json',
		buffer: Buffer.from('{"hello":"world"}')
	});
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByRole('alert')).toContainText("isn't a Wrenchlog vehicle file");
});

test('the app can be installed: manifest and icons load without a login', async ({
	playwright,
	baseURL
}) => {
	const anonymous = await playwright.request.newContext({
		baseURL,
		storageState: { cookies: [], origins: [] }
	});
	const manifest = await anonymous.get('/manifest.webmanifest', { maxRedirects: 0 });
	expect(manifest.status()).toBe(200);
	const body = (await manifest.json()) as {
		name: string;
		icons: { src: string }[];
	};
	expect(body).toMatchObject({ name: 'Wrenchlog', display: 'standalone', start_url: '/' });
	for (const icon of [...body.icons.map((i) => i.src), '/apple-touch-icon.png']) {
		const response = await anonymous.get(icon, { maxRedirects: 0 });
		expect(response.status(), icon).toBe(200);
		expect(response.headers()['content-type']).toBe('image/png');
	}
	await anonymous.dispose();
});

test('exporting needs a login', async ({ playwright, baseURL }) => {
	const anonymous = await playwright.request.newContext({
		baseURL,
		storageState: { cookies: [], origins: [] }
	});
	const response = await anonymous.get('/v/first-bike/export', { maxRedirects: 0 });
	expect(response.status()).toBe(303);
	expect(response.headers().location).toMatch(/^\/login/);
	await anonymous.dispose();
});

test('a large Wrenchlog file imports (over the 512 KB default upload limit)', async ({
	page
}, info) => {
	const now = new Date().toISOString();
	const tasks = Array.from({ length: 150 }, (_, i) => ({
		id: `t${i}`,
		groupId: null,
		name: `Task ${i}`,
		intervalKm: 1000 + i,
		notes: 'x'.repeat(4000),
		order: i
	}));
	const file = {
		format: 'wrenchlog-vehicle',
		formatVersion: 1,
		exportedAt: now,
		appVersion: 'dev',
		vehicle: {
			schemaVersion: 1,
			vehicle: {
				id: 'big',
				type: 'car',
				name: `Big ${info.project.name} ${Date.now().toString(36)}`,
				createdAt: now,
				updatedAt: now
			},
			tasks
		}
	};
	const buffer = Buffer.from(JSON.stringify(file));
	expect(buffer.length).toBeGreaterThan(512 * 1024);

	await page.goto('/garage/new');
	await page.getByLabel('Wrenchlog file', { exact: true }).setInputFiles({
		name: 'big.wrenchlog.json',
		mimeType: 'application/json',
		buffer
	});
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	await page.goto(`${new URL(page.url()).pathname}/more`);
	await expect(page.getByText('150 tasks')).toBeVisible();
});

test('export without private things: unticked parts stay out', async ({ page }, info) => {
	const name = `Private ${info.project.name} ${Date.now().toString(36)}`;
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(name);
	await page.getByLabel('Odometer now').fill('3,000');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;

	await page.goto(`${v}/log`);
	await page.getByLabel('Title').fill('Made-up wash');
	await page.getByLabel('Cost').fill('987.65');
	await page.getByLabel('Notes').fill('SECRET-service-note');
	await page.getByRole('button', { name: /^Save/ }).click();
	await expect(page).toHaveURL(new RegExp(`${v}$`));

	await page.goto(`${v}/more`);
	await page.getByRole('link', { name: /Export vehicle/ }).click();
	await expect(page.getByRole('heading', { name: 'Export vehicle' })).toBeVisible();
	for (const option of ['Costs and prices', 'Your notes', 'Manuals and documents']) {
		const box = await page.locator('label', { hasText: option }).boundingBox();
		expect(box!.height).toBeGreaterThanOrEqual(44);
	}
	await page.getByLabel(/Costs and prices/).uncheck();
	await page.getByLabel(/Your notes/).uncheck();
	const downloading = page.waitForEvent('download');
	await page.getByRole('button', { name: 'Download the Wrenchlog file' }).click();
	const text = await readFile(await (await downloading).path(), 'utf8');
	expect(text).toContain('Made-up wash');
	expect(text).not.toContain('SECRET-service-note');
	expect(text).not.toContain('987.65');

	// The stored vehicle keeps them, and a plain export has them.
	const full = await (await page.request.get(`${v}/export`)).text();
	expect(full).toContain('SECRET-service-note');
	expect(full).toContain('987.65');
});

test('download everything: one zip with every vehicle and the settings', async ({ page }, info) => {
	const name = `Everything ${info.project.name} ${Date.now().toString(36)}`;
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(name);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const slug = new URL(page.url()).pathname.split('/')[2];

	await page.goto('/settings');
	const downloading = page.waitForEvent('download');
	await page.getByRole('link', { name: 'Download everything' }).click();
	const download = await downloading;
	expect(download.suggestedFilename()).toMatch(/^wrenchlog-everything-\d{4}-\d{2}-\d{2}\.zip$/);
	const zip = await readFile(await download.path());
	expect(zip.subarray(0, 4).toString('latin1')).toBe('PK\u0003\u0004');
	// Entries are stored as they are, so their names and text can be found in the bytes.
	const bytes = zip.toString('utf8');
	expect(bytes).toContain('README.txt');
	expect(bytes).toContain('settings.json');
	expect(bytes).toContain(`vehicles/${slug}.wrenchlog.json`);
	expect(bytes).toContain(name);
	expect(bytes).not.toContain('passwordHash');

	// Importing the zip itself says what to do instead.
	await page.goto('/garage/new');
	await page.getByLabel('Wrenchlog file', { exact: true }).setInputFiles(await download.path());
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByText(/This is a zip file/)).toBeVisible();
});
