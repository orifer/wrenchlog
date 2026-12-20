import { expect, test } from '@playwright/test';
import { PASSWORD } from '../playwright.config';

test('garage shows the vehicles and the version footer', async ({ page }) => {
	await page.goto('/garage');
	await expect(page.getByRole('heading', { level: 1, name: 'Garage' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'First bike' })).toBeVisible();
	await expect(page.getByRole('contentinfo')).toContainText('Wrenchlog');
});

test('light theme is the default', async ({ page }) => {
	await page.goto('/garage');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('theme choice is kept per device and applied on the server', async ({ page }) => {
	await page.goto('/settings');
	await page.getByRole('button', { name: /^Dark/ }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	await expect(page.getByRole('button', { name: /^Dark/ })).toHaveAttribute('aria-pressed', 'true');
	const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
	expect(background).toBe('rgb(18, 18, 18)');
});

test('the design page is left out of the released app', async ({ page }) => {
	const response = await page.goto('/design');
	expect(response?.status()).toBe(404);
});

test('health check answers without logging in', async ({ playwright, baseURL }) => {
	const anonymous = await playwright.request.newContext({
		baseURL,
		storageState: { cookies: [], origins: [] }
	});
	const response = await anonymous.get('/healthz');
	expect(response.ok()).toBe(true);
	expect(await response.json()).toMatchObject({ status: 'ok' });
	await anonymous.dispose();
});

test.describe('logged out', () => {
	test.use({ storageState: { cookies: [], origins: [] } });

	test('every page asks for the password, then returns to it', async ({ page }) => {
		await page.goto('/settings');
		await expect(page).toHaveURL(/\/login\?next=%2Fsettings$/);
		await expect(page.getByRole('heading', { name: 'Wrenchlog' })).toBeVisible();

		await page.getByLabel('Password').fill('not the password');
		await page.getByRole('button', { name: 'Log in' }).click();
		await expect(page.getByRole('alert')).toHaveText('Wrong password');

		await page.getByLabel('Password').fill(PASSWORD);
		await page.getByRole('button', { name: 'Log in' }).click();
		await expect(page).toHaveURL(/\/settings$/);
	});

	test('the design page is not public', async ({ page }) => {
		await page.goto('/design');
		await expect(page).toHaveURL(/\/login/);
	});

	test('a login lasts 90 days in an HttpOnly cookie, and logging out ends it', async ({
		page,
		context
	}) => {
		await page.goto('/login');
		await page.getByLabel('Password').fill(PASSWORD);
		await page.getByRole('button', { name: 'Log in' }).click();
		await expect(page).not.toHaveURL(/\/login/);

		const cookie = (await context.cookies()).find((c) => c.name === 'wl-session');
		expect(cookie?.httpOnly).toBe(true);
		expect(cookie?.sameSite).toBe('Lax');
		const days = ((cookie?.expires ?? 0) * 1000 - Date.now()) / 86_400_000;
		expect(days).toBeGreaterThan(89);

		await page.goto('/settings');
		await page.getByRole('button', { name: 'Log out', exact: true }).click();
		await expect(page).toHaveURL(/\/login$/);
		await page.goto('/settings');
		await expect(page).toHaveURL(/\/login/);
	});
});

test('a form sent after the login ran out keeps what was typed and says why', async ({
	page,
	context
}) => {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill('Made-up bike after logout');
	// The login runs out while the form is open.
	await context.clearCookies({ name: 'wl-session' });
	await page.getByRole('button', { name: 'Add vehicle' }).click();

	await expect(page.getByRole('alert')).toContainText('Your login ran out');
	await expect(page).toHaveURL(/\/garage\/new$/);
	await expect(page.getByLabel('Name')).toHaveValue('Made-up bike after logout');

	// Log in again in another tab, then save here again.
	const other = await context.newPage();
	await other.goto('/login');
	await other.getByLabel('Password').fill(PASSWORD);
	await other.getByRole('button', { name: 'Log in' }).click();
	await expect(other).not.toHaveURL(/\/login/);
	await other.close();
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);

	// Without the page's script the login page itself says so.
	await context.clearCookies({ name: 'wl-session' });
	await page.goto('/login?expired=1&next=%2Fgarage%2Fnew');
	await expect(page.getByRole('alert')).toContainText('wasn’t saved');
});

test('the password is changed on its own page, and a wrong current one is refused', async ({
	page
}) => {
	await page.goto('/settings');
	await page.getByRole('link', { name: 'Change password' }).click();
	await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible();
	await page.getByLabel('Current password').fill('not the password');
	await page.getByLabel('New password', { exact: true }).fill('a made-up new password');
	await page.getByLabel('Repeat new password').fill('a made-up new password');
	await page.getByRole('button', { name: 'Change password' }).click();
	await expect(page.getByRole('alert')).toHaveText('The current password is wrong');
	await expect(page).toHaveURL(/\/settings\/password$/);
});
