import { expect, test } from '@playwright/test';

// Made-up example data only.
test('a year in review: distance, money, work done and what comes next', async ({ page }, info) => {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Review ${info.project.name} ${Date.now().toString(36)}`);
	await page.getByLabel('Odometer now').fill('5210');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;
	const year = new Date().getFullYear();

	await page.goto(`${v}/tasks/new`);
	await page.getByLabel('Name').fill('Air filter – clean');
	await page.getByLabel('Every', { exact: true }).fill('4700');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).not.toHaveURL(/tasks\/new/);

	await page.goto(`${v}/log`);
	await page.getByLabel('Title').fill('Made-up spring check');
	await page.getByLabel('Cost').fill('47.30');
	await page.getByRole('checkbox', { name: 'Air filter – clean' }).check();
	await page.getByRole('button', { name: /^Save/ }).click();
	await expect(page).toHaveURL(new RegExp(`${v}$`));

	await page.goto(`${v}/more`);
	await page.getByRole('link', { name: /Year in review/ }).click();
	await expect(page.getByRole('heading', { name: 'Year in review' })).toBeVisible();
	await expect(page.getByRole('heading', { name: String(year) })).toBeVisible();
	await expect(page.getByText('€47.30').first()).toBeVisible();
	await expect(page.getByRole('heading', { name: /Work done · 1 service/ })).toBeVisible();
	await expect(page.getByRole('link', { name: /Made-up spring check/ })).toBeVisible();
	// One reading only: no month can be known yet, and the chart says so.
	await expect(page.getByText(/no month is known yet/)).toBeVisible();
	await page.getByText('As a table').click();
	await expect(page.getByRole('cell', { name: 'not known' }).first()).toBeVisible();
	await expect(page.getByRole('heading', { name: `Coming in ${year + 1}` })).toBeVisible();
});
