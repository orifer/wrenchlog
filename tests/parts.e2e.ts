import { expect, test, type Page } from '@playwright/test';

// Made-up example data only.
async function newVehicle(page: Page, project: string): Promise<string> {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Parts ${project} ${Date.now().toString(36)}`);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return new URL(page.url()).pathname;
}

async function newTask(page: Page, v: string, name: string) {
	await page.goto(`${v}/tasks/new`);
	await page.getByLabel('Name').fill(name);
	await page.getByLabel('Every', { exact: true }).fill('6000');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).not.toHaveURL(/tasks\/new/);
}

async function openTask(page: Page, v: string, name: string) {
	await page.goto(`${v}/tasks`);
	await page.getByRole('main').getByRole('link', { name }).click();
	await expect(page.getByRole('heading', { name })).toBeVisible();
}

test('parts: add from a task, see them on it, find, edit and delete', async ({ page }, info) => {
	const v = await newVehicle(page, info.project.name);
	await newTask(page, v, 'Engine oil – renew');
	await newTask(page, v, 'Oil filter – renew');

	// From the task: nothing yet, add a part for it.
	await openTask(page, v, 'Engine oil – renew');
	const needs = page.getByRole('region', { name: 'What you need' });
	await expect(needs).toBeVisible();
	await needs.getByRole('link', { name: '+ Add a part' }).click();
	await expect(page.getByRole('checkbox', { name: 'Engine oil – renew' })).toBeChecked();

	// A mistake first: links must be web addresses; ticks and fields are kept.
	await page.getByLabel('Name').fill('Oil filter');
	await page.getByLabel('Part numbers (optional)').fill('XF-204, XF204RC');
	await page.getByLabel('Where to buy (optional)').fill('shop.example/filter');
	await page.getByLabel('Price (optional)').fill('12,50');
	await page.getByRole('checkbox', { name: 'Oil filter – renew' }).check();
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('Use web addresses starting with https://')).toBeVisible();
	await expect(page.getByLabel('Name')).toHaveValue('Oil filter');
	await expect(page.getByRole('checkbox', { name: 'Oil filter – renew' })).toBeChecked();
	await page.getByLabel('Where to buy (optional)').fill('https://www.shop.example/filter');
	await page.getByRole('button', { name: 'Save' }).click();

	// Back on the task, with the part and its total.
	await expect(page.getByRole('heading', { name: 'Engine oil – renew' })).toBeVisible();
	await expect(needs).toContainText('Oil filter');
	await expect(needs).toContainText('XF-204 or XF204RC');
	await expect(needs).toContainText('≈ €12.50');

	// A second part from the parts list.
	await page.goto(`${v}/more`);
	await page
		.getByRole('main')
		.getByRole('link', { name: /^Parts/ })
		.click();
	await page.getByRole('link', { name: '+ Add part' }).click();
	await page.getByLabel('Name').fill('Engine oil 10W-40');
	await page.getByLabel('How many (optional)').fill('4 L');
	await page.getByLabel('Price (optional)').fill('36');
	await page.getByRole('checkbox', { name: 'Engine oil – renew' }).check();
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(/\/parts$/);
	await expect(page.getByRole('link', { name: /Oil filter/ })).toContainText(
		'Engine oil – renew and 1 more · shop.example'
	);

	// More counts them; the task adds them up.
	await page.goto(`${v}/more`);
	await expect(page.getByRole('main').getByRole('link', { name: /^Parts/ })).toContainText('2');
	await openTask(page, v, 'Engine oil – renew');
	await expect(needs).toContainText('≈ €48.50');

	// The notebook search finds a part by its number, dashes or not.
	await page.goto(`${v}/notebook?q=xf204`);
	const found = page.getByRole('region', { name: 'Parts' });
	await expect(found).toContainText('Oil filter');

	// Edit: no longer for the oil change.
	await found.getByRole('link', { name: /Oil filter/ }).click();
	await expect(page.getByLabel('Part numbers (optional)')).toHaveValue('XF-204, XF204RC');
	await page.getByRole('checkbox', { name: 'Engine oil – renew' }).uncheck();
	await page.getByRole('button', { name: 'Save' }).click();
	await openTask(page, v, 'Engine oil – renew');
	await expect(needs).not.toContainText('Oil filter');
	await expect(needs).toContainText('≈ €36.00');

	// Delete the oil.
	await needs.getByRole('link', { name: /Engine oil 10W-40/ }).click();
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Delete this part' }).click();
	await expect(page).toHaveURL(/\/parts$/);
	await expect(page.getByRole('link', { name: /Engine oil 10W-40/ })).toHaveCount(0);
});

test('a shopping list on the road ahead and the job card', async ({ page }, info) => {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Shop ${info.project.name} ${Date.now().toString(36)}`);
	await page.getByLabel('Odometer now').fill('10000');
	await page.getByLabel('Roughly how far per year').fill('3650');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;

	// Two tasks due close together.
	for (const [name, last] of [
		['Sump oil – renew', '4200'],
		['Sump filter – renew', '4300']
	]) {
		await page.goto(`${v}/tasks/new`);
		await page.getByLabel('Name').fill(name);
		await page.getByLabel('Every', { exact: true }).fill('6000');
		await page.locator('input[name=baselineKm]').fill(last);
		await page.getByRole('button', { name: 'Save', exact: true }).click();
		await expect(page).not.toHaveURL(/tasks\/new/);
	}

	// A filter both need, oil for one, and a wrench still to buy.
	const part = async (name: string, price: string, tasks: string[], link = '') => {
		await page.goto(`${v}/parts/new`);
		await page.getByLabel('Name').fill(name);
		await page.getByLabel('Price (optional)').fill(price);
		if (link) await page.getByLabel('Where to buy (optional)').fill(link);
		for (const t of tasks) await page.getByRole('checkbox', { name: t }).check();
		await page.getByRole('button', { name: 'Save' }).click();
		await expect(page).not.toHaveURL(/parts\/new/);
	};
	await part(
		'Made-up filter',
		'12.50',
		['Sump oil – renew', 'Sump filter – renew'],
		'https://www.shop.example/filter'
	);
	await part('Made-up oil', '36', ['Sump oil – renew']);
	await page.goto(`${v}/tools/new`);
	await page.getByLabel('Name').fill('Made-up filter wrench');
	await page.getByRole('radio', { name: 'On the wishlist' }).check();
	await page.getByLabel('Price (optional)').fill('15');
	await page.getByRole('checkbox', { name: 'Sump filter – renew' }).check();
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).not.toHaveURL(/tools\/new/);

	// The stop on the road ahead: the filter once, everything added up.
	await page.goto(v);
	const list = page.locator('.stop .shopping');
	await expect(list.locator('summary')).toContainText('To buy · 3');
	await expect(list.locator('summary')).toContainText('€63.50');
	await list.locator('summary').click();
	await expect(list.getByRole('link', { name: 'shop.example' })).toHaveAttribute(
		'href',
		'https://www.shop.example/filter'
	);
	await expect(list).toContainText('Tool, on the wishlist');

	// The job card follows the ticks.
	await page.goto(`${v}/log`);
	await page.waitForLoadState('networkidle');
	const card = page.locator('.shopping');
	await expect(card.locator('summary')).toContainText('To buy · 3');
	await page.getByRole('checkbox', { name: /Sump filter – renew/ }).uncheck();
	await expect(card.locator('summary')).toContainText('To buy · 2');
	await expect(card.locator('summary')).toContainText('€48.50');
	await page.getByRole('checkbox', { name: /Sump oil – renew/ }).uncheck();
	await expect(card).toHaveCount(0);
});
