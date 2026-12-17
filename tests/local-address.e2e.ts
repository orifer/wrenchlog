import { expect, test } from '@playwright/test';
import { PASSWORD } from '../playwright.config';

// ORIGIN is http://localhost:<port>. 127.0.0.1 stands in for the server's address on the
// local network: a second address the app must work at, besides the public one.
test.use({ storageState: { cookies: [], origins: [] } });

test('log in at the local address as well as the public one', async ({ page, baseURL }) => {
	const local = baseURL!.replace('localhost', '127.0.0.1');
	await page.goto(`${local}/login`);
	await page.getByLabel('Password').fill(PASSWORD);
	await page.getByRole('button', { name: /log in/i }).click();
	await expect(page).not.toHaveURL(/\/login/);
	await expect(page).toHaveURL(new RegExp(`^${local.replace(/[.]/g, '\\.')}`));

	// The login stuck: the cookie isn't marked secure on plain http.
	const [cookie] = (await page.context().cookies(local)).filter((c) => c.httpOnly);
	expect(cookie.secure).toBe(false);
	await page.goto(`${local}/settings`);
	await expect(page).toHaveURL(/\/settings$/);
});

test('a form sent from another site is refused', async ({ request, baseURL }) => {
	const response = await request.post(`${baseURL}/login`, {
		headers: { origin: 'https://evil.example' },
		form: { password: PASSWORD },
		maxRedirects: 0
	});
	expect(response.status()).toBe(403);
});
