import { expect, test as setup } from '@playwright/test';
import { PASSWORD, SETUP_CODE } from '../playwright.config';

// Runs once, before the phone and desktop projects, on an empty data folder.
setup('first start: password, first vehicle, then straight to it', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/setup$/);

	// Nothing else is reachable before setup.
	await page.goto('/settings');
	await expect(page).toHaveURL(/\/setup$/);

	await page.getByLabel('Setup code').fill('WRNG-CODE');
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByLabel('Repeat password').fill(PASSWORD);
	await page.getByRole('button', { name: 'Set password' }).click();
	await expect(page.getByRole('alert')).toContainText('setup code is wrong');

	await page.getByLabel('Setup code').fill(SETUP_CODE.toLowerCase());
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByLabel('Repeat password').fill(PASSWORD);
	await page.getByRole('button', { name: 'Set password' }).click();

	// No vehicles yet: start by adding one.
	await expect(page).toHaveURL(/\/garage\/new$/);
	await expect(page.getByText('Welcome.')).toBeVisible();

	// Setup can't be repeated once a password exists.
	await page.goto('/setup');
	await expect(page).not.toHaveURL(/\/setup$/);

	await page.goto('/garage/new');
	await page.getByLabel('Name').fill('First bike');
	await page.getByLabel('Odometer now').fill('5,000');
	await page.getByLabel('Roughly how far per year').fill('4000');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/first-bike$/);
	await expect(page.getByRole('heading', { name: 'No tasks yet' })).toBeVisible();

	// With exactly one active vehicle the app opens on it.
	await page.goto('/');
	await expect(page).toHaveURL(/\/v\/first-bike$/);

	await page.context().storageState({ path: 'test-results/.auth/state.json' });
});
