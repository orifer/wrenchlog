import { expect, test, type Page } from '@playwright/test';

// Made-up example data only.
async function newVehicle(page: Page, project: string): Promise<string> {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Tools ${project} ${Date.now().toString(36)}`);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return new URL(page.url()).pathname;
}

async function openTask(page: Page, v: string, name: string) {
	await page.goto(`${v}/tasks`);
	await page.getByRole('main').getByRole('link', { name }).click();
	await expect(page.getByRole('heading', { name })).toBeVisible();
}

test('tools: wishlist from a task, got it, find, edit and delete', async ({ page }, info) => {
	const v = await newVehicle(page, info.project.name);
	await page.goto(`${v}/tasks/new`);
	await page.getByLabel('Name').fill('Chain – adjust');
	await page.getByLabel('Every', { exact: true }).fill('1000');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).not.toHaveURL(/tasks\/new/);

	// From the task: a tool to buy.
	await openTask(page, v, 'Chain – adjust');
	const needs = page.getByRole('region', { name: 'What you need' });
	await needs.getByRole('link', { name: '+ Add a tool' }).click();
	await expect(page.getByRole('checkbox', { name: 'Chain – adjust' })).toBeChecked();
	await page.getByLabel('Name').fill('Rear paddock stand');
	await page.getByRole('radio', { name: 'On the wishlist' }).check();
	await page.getByLabel('Price (optional)').fill('71');
	await page.getByLabel('Where to buy (optional)').fill('https://shop.example/stand');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('heading', { name: 'Chain – adjust' })).toBeVisible();
	await expect(needs).toContainText('Rear paddock stand');
	await expect(needs).toContainText('To buy · €71.00');

	// One you have, from the tools list.
	await page.goto(`${v}/more`);
	await page
		.getByRole('main')
		.getByRole('link', { name: /^Tools/ })
		.click();
	await page.getByRole('link', { name: '+ Add tool' }).click();
	await page.getByLabel('Name').fill('Torque wrench');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(/\/tools$/);
	const wishlist = page.getByRole('region', { name: 'Wishlist' });
	const garage = page.getByRole('region', { name: 'In the garage' });
	await expect(wishlist).toContainText('€71.00 to buy');
	await expect(wishlist).toContainText('Chain – adjust · shop.example');
	await expect(garage).toContainText('Torque wrench');

	// More says what's to buy.
	await page.goto(`${v}/more`);
	await expect(page.getByRole('main').getByRole('link', { name: /^Tools/ })).toContainText(
		'1 to buy'
	);

	// Got it: the stand moves to the garage.
	await page.goto(`${v}/tools`);
	await page.getByRole('button', { name: 'Got it: Rear paddock stand' }).click();
	await expect(wishlist).toHaveCount(0);
	await expect(garage).toContainText('Rear paddock stand');
	await openTask(page, v, 'Chain – adjust');
	await expect(needs).toContainText('In the garage');

	// Search finds it; edit it back onto the wishlist.
	await page.goto(`${v}/notebook?q=paddock`);
	await page
		.getByRole('region', { name: 'Tools' })
		.getByRole('link', { name: /Rear paddock stand/ })
		.click();
	await expect(page.getByRole('radio', { name: 'I have it' })).toBeChecked();
	await page.getByRole('radio', { name: 'On the wishlist' }).check();
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(wishlist).toContainText('Rear paddock stand');

	// Delete the wrench.
	await garage.getByRole('link', { name: /Torque wrench/ }).click();
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Delete this tool' }).click();
	await expect(page).toHaveURL(/\/tools$/);
	await expect(page.getByRole('link', { name: /Torque wrench/ })).toHaveCount(0);
});
