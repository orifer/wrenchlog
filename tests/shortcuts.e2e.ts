import { expect, test, type Page } from '@playwright/test';

// Made-up example data only.
async function newVehicle(page: Page, name: string): Promise<string> {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(name);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return new URL(page.url()).pathname;
}

test('home-screen shortcuts open the vehicle used last on this device', async ({ page }, info) => {
	const manifest = (await (await page.request.get('/manifest.webmanifest')).json()) as {
		shortcuts: { short_name: string; url: string }[];
	};
	expect(manifest.shortcuts.map((s) => [s.short_name, s.url])).toEqual([
		['Update km', '/last/km'],
		['Log service', '/last/log']
	]);

	const id = `${info.project.name} ${Date.now().toString(36)}`;
	const first = await newVehicle(page, `Shortcut one ${id}`);
	await page.goto('/last/km');
	await expect(page).toHaveURL(`${first}/km`);

	const second = await newVehicle(page, `Shortcut two ${id}`);
	await page.goto('/last/log');
	await expect(page).toHaveURL(`${second}/log`);

	// Its data loaded without the page being shown, as when the pointer rests on a link
	// and the browser preloads it, doesn't count.
	await page.goto(first);
	await page.request.get(`${second}/__data.json`);
	await page.goto('/last/km');
	await expect(page).toHaveURL(`${first}/km`);

	// Deleted since: the garage instead.
	await page.goto(second);
	await page.goto(`${second}/delete`);
	await page.getByLabel(/to confirm/).fill(`Shortcut two ${id}`);
	await page.getByRole('button', { name: 'Delete for good' }).click();
	await expect(page).toHaveURL(/\/garage$/);
	await page.goto('/last/km');
	await expect(page).toHaveURL(/\/garage$/);

	expect((await page.request.get('/last/elsewhere')).status()).toBe(404);
});

test.describe('logged out', () => {
	test.use({ storageState: { cookies: [], origins: [] } });

	test('a shortcut asks for the password, then goes on', async ({ page }) => {
		await page.goto('/last/log');
		await expect(page).toHaveURL(/\/login\?next=%2Flast%2Flog$/);
	});
});
