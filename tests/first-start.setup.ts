import { expect, test as setup } from '@playwright/test';
import { PASSWORD, SETUP_CODE } from '../playwright.config';

setup('first start asks for the setup code and a password', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveURL(/\/setup$/);

	// The settings and login pages are not reachable before setup.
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
	await expect(page).toHaveURL(/\/$/);
	await expect(page.getByRole('heading', { level: 1, name: 'Wrenchlog' })).toBeVisible();

	// Setup can't be repeated once a password exists.
	await page.goto('/setup');
	await expect(page).toHaveURL(/\/$/);

	await page.context().storageState({ path: 'test-results/.auth/state.json' });
});
