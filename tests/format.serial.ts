import { expect, test, type Page } from '@playwright/test';

// Made-up example data only. Changes app-wide settings: runs after the other tests.
async function setFormat(page: Page, numbers: string, dates: string) {
	await page.goto('/settings');
	const section = page.getByRole('region', { name: 'Numbers and dates' });
	await section.getByLabel('Numbers').selectOption({ label: numbers });
	await section.getByLabel('Dates').selectOption({ index: dates === 'iso' ? 4 : 0 });
	await section.getByRole('button', { name: 'Save' }).click();
	await expect(
		page.getByRole('region', { name: 'Numbers and dates' }).getByText('Saved')
	).toBeVisible();
}

test('numbers and dates: written the chosen way, typed either way, then back', async ({ page }) => {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Format ${Date.now().toString(36)}`);
	await page.getByLabel('Odometer now').fill('41250');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;

	await page.goto(`${v}/costs/new`);
	await page.getByLabel('What (optional)').fill('Made-up ferry');
	await page.getByRole('radio', { name: 'Parking' }).check();
	await page.getByLabel('Amount').fill('1250.50');
	await page.getByLabel('Date').fill('2026-03-04');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('€1,250.50').first()).toBeVisible();
	await page.goto(`${v}/costs?year=2026`);
	await expect(page.getByText(/4 Mar 2026/).first()).toBeVisible();

	try {
		await setFormat(page, '41.250,50', 'iso');
		await page.goto(v);
		await expect(page.getByText('41.250 km').first()).toBeVisible();
		await page.goto(`${v}/costs?year=2026`);
		await expect(page.getByText('€1.250,50').first()).toBeVisible();
		await expect(page.getByText(/2026-03-04/).first()).toBeVisible();
		// The form shows the amount with a decimal comma and reads it back.
		await page.getByRole('link', { name: /Made-up ferry/ }).click();
		await expect(page.getByLabel('Amount')).toHaveValue('1250,50');
		await page.getByLabel('Amount').fill('1.300,25');
		await page.getByRole('button', { name: 'Save' }).click();
		await expect(page.getByText('€1.300,25').first()).toBeVisible();
	} finally {
		await setFormat(page, '41,250.50', 'day-month');
	}
	await page.goto(`${v}/costs?year=2026`);
	await expect(page.getByText('€1,300.25').first()).toBeVisible();
	await expect(page.getByText(/4 Mar 2026/).first()).toBeVisible();
});
