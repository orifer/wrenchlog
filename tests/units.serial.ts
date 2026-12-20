import { expect, test, type Locator, type Page } from '@playwright/test';
import { toast } from './helpers';

// Made-up example data only. Changes app-wide settings: runs after the other tests,
// one at a time within this file.
test('units: miles, psi and lb-ft are shown and entered, then back to km', async ({ page }) => {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Units ${Date.now().toString(36)}`);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;
	await page.goto(`${v}/km`);
	await page.getByLabel('Odometer').fill('16093');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('16,093 km')).toBeVisible();

	// A torque value in the notebook.
	await page.goto(`${v}/notebook/new/value`);
	await page.getByLabel('Title').fill('Axle nut');
	await page.getByLabel('Value', { exact: true }).fill('110');
	await page.getByLabel('Unit (optional)').fill('Nm');
	await page.getByRole('button', { name: 'Save' }).click();

	// Switch to imperial.
	const units = page.getByRole('region', { name: 'Units' });
	await page.goto('/settings');
	await units.getByRole('radio', { exact: true, name: 'miles' }).check();
	await units.getByRole('radio', { exact: true, name: 'psi' }).check();
	await units.getByRole('radio', { exact: true, name: 'lb-ft' }).check();
	// Each tap saves; wait until the last one is in.
	await expect(toast(page)).toHaveText('Saved');
	await page.waitForLoadState('networkidle');

	// The odometer reads in miles; an interval entered in miles is kept.
	await page.goto(v);
	await expect(page.getByText('10,000 mi')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Update miles' })).toBeVisible();
	await page.goto(`${v}/tasks/new`);
	await page.getByLabel('Name').fill('Chain – adjust');
	await page.getByLabel('Every', { exact: true }).fill('500');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).toHaveURL(/\/tasks$/);
	await expect(page.getByRole('main')).toContainText('500 mi');
	await page.getByRole('main').getByRole('link', { name: 'Chain – adjust' }).click();
	await page.getByRole('link', { name: 'Edit' }).click();
	await expect(page.getByLabel('Every', { exact: true })).toHaveValue('500');

	// Notebook values show the conversion.
	await page.goto(`${v}/notebook`);
	await expect(page.getByText('≈ 81 lb-ft')).toBeVisible();

	// Back to metric: the same interval in km.
	await page.goto('/settings');
	await units.getByRole('radio', { exact: true, name: 'km' }).check();
	await units.getByRole('radio', { exact: true, name: 'bar' }).check();
	await units.getByRole('radio', { exact: true, name: 'Nm' }).check();
	await expect(toast(page)).toHaveText('Saved');
	await page.waitForLoadState('networkidle');
	await page.goto(`${v}/tasks`);
	await expect(page.getByRole('main')).toContainText('805 km');
	await page.goto(`${v}/notebook`);
	await expect(page.getByText('≈ 81 lb-ft')).toHaveCount(0);
});

async function setFormat(page: Page, numbers: string, dates: string) {
	await page.goto('/settings');
	await pickFormat(page, 'Numbers', (options) => options.filter({ hasText: numbers }));
	await pickFormat(page, 'Dates', (options) => options.nth(dates === 'iso' ? 4 : 0));
}

/** Picking a format saves it at once and loads the page again, written the new way. */
async function pickFormat(page: Page, label: string, which: (options: Locator) => Locator) {
	const select = page.getByRole('region', { name: 'Numbers and dates' }).getByLabel(label);
	const value = await which(select.locator('option')).getAttribute('value');
	if (!value || (await select.inputValue()) === value) return;
	await Promise.all([
		page.waitForResponse((r) => r.request().method() === 'POST'),
		select.selectOption(value)
	]);
	await page.waitForLoadState('load');
	await expect(toast(page)).toHaveText('Saved');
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
