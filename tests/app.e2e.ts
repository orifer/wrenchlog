import { expect, test } from '@playwright/test';

test('home page shows the app name and version footer', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { level: 1, name: 'Wrenchlog' })).toBeVisible();
	await expect(page.getByRole('contentinfo')).toContainText('Wrenchlog');
});

test('light theme is the default', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('theme choice is kept and applied on the server', async ({ page }) => {
	await page.goto('/design');
	await page
		.getByRole('radiogroup', { name: 'Theme' })
		.getByRole('radio', { name: 'Dark' })
		.click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

	await page.reload();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
	const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
	expect(background).toBe('rgb(18, 18, 18)');
});

test('health check answers', async ({ request }) => {
	const response = await request.get('/healthz');
	expect(response.ok()).toBe(true);
	expect(await response.json()).toMatchObject({ status: 'ok' });
});
