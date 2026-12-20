import { expect, test } from '@playwright/test';

// Made-up example data only.
test('report: open and download the service history', async ({ page }, info) => {
	const name = `Report ${info.project.name} ${Date.now().toString(36)}`;
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(name);
	await page.getByLabel('Odometer now').fill('12000');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;

	await page.goto(`${v}/edit`);
	await page.waitForLoadState('networkidle');
	await page.getByLabel('VIN').fill('TESTVIN0000009876');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).not.toHaveURL(/\/edit$/);

	await page.goto(`${v}/more`);
	await page.getByRole('link', { name: /Service history report/ }).click();
	await expect(page.getByRole('heading', { name: 'Service history report' })).toBeVisible();
	// The options are as easy to tap as the buttons.
	for (const option of ['Costs', 'Notes on services', 'Odometer readings', /The full VIN/]) {
		const box = await page.locator('label', { hasText: option }).boundingBox();
		expect(box!.height).toBeGreaterThanOrEqual(44);
	}

	// Opens in a new tab, VIN masked by default.
	const [report] = await Promise.all([
		page.waitForEvent('popup'),
		page.getByRole('button', { name: 'Open the report' }).click()
	]);
	await expect(report.getByRole('heading', { name })).toBeVisible();
	await expect(report.getByRole('definition').filter({ hasText: '12,000 km' })).toBeVisible();
	// The odometer readings are in by default.
	await expect(report.getByRole('heading', { name: 'Odometer readings' })).toBeVisible();
	await expect(report.getByText('•••••••••••••9876')).toBeVisible();
	await expect(report.getByText('No services recorded yet.')).toBeVisible();
	await report.close();

	// The full VIN, as a file.
	await page.getByLabel(/The full VIN/).check();
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page.getByRole('button', { name: 'Download as a file' }).click()
	]);
	expect(download.suggestedFilename()).toMatch(/-service-history-\d{4}-\d{2}-\d{2}\.html$/);
	const { readFile } = await import('node:fs/promises');
	const html = await readFile(await download.path(), 'utf8');
	expect(html).toContain('TESTVIN0000009876');
});
