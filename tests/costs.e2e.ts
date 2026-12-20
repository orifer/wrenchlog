import { expect, test, type Page } from '@playwright/test';

// Made-up example data only.
async function newVehicle(page: Page, project: string): Promise<string> {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Costs ${project} ${Date.now().toString(36)}`);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return new URL(page.url()).pathname;
}

test('costs: add, see the year, edit and delete', async ({ page }, info) => {
	const v = await newVehicle(page, info.project.name);
	const year = new Date().getFullYear();

	await page.goto(`${v}/more`);
	await page
		.getByRole('main')
		.getByRole('link', { name: /^Costs/ })
		.click();
	await expect(page.getByText(`Nothing in ${year} yet`)).toBeVisible();

	// A yearly tax from 1 January.
	await page.getByRole('link', { name: '+ Add cost' }).click();
	await page.getByLabel('What (optional)').fill('Road tax');
	await page.getByRole('radio', { name: 'Tax' }).check();
	await page.getByLabel('Amount').fill('98,50');
	await page.getByLabel('Date').fill(`${year}-01-01`);
	await page.getByRole('radio', { name: 'Every year' }).check();
	await expect(page.getByLabel('Ends (optional)')).toBeVisible();
	await page.getByLabel('Remind me').selectOption({ label: 'Two weeks before' });
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(new RegExp(`/costs\\?year=${year}$`));
	await expect(page.getByText('€98.50').first()).toBeVisible();
	// Next year's list says it comes with a reminder; the form keeps it.
	await page.goto(`${v}/costs?year=${year + 1}`);
	await expect(page.getByText(/Every year since .*\s·\swith a reminder/)).toBeVisible();
	await page.getByRole('link', { name: /Road tax/ }).click();
	await expect(page.getByLabel('Remind me')).toHaveValue('14');
	await page.goto(`${v}/costs`);

	// A one-off in a category of your own, after a mistake.
	await page.getByRole('link', { name: '+ Add cost' }).click();
	await page.getByLabel('What (optional)').fill('Ferry ticket');
	await page.getByLabel('Amount').fill('45');
	await page.getByLabel('Date').fill(`${year}-01-01`);
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('Pick a category or type one')).toBeVisible();
	await expect(page.getByLabel('Amount')).toHaveValue('45');
	await page.getByRole('radio', { name: 'Other…' }).check();
	await page.getByLabel('Other category').fill('Travel');
	await page.getByRole('button', { name: 'Save' }).click();

	await expect(page.getByText('Spent so far')).toBeVisible();
	await expect(page.getByText('€143.50')).toBeVisible();
	const bars = page.getByRole('list').first();
	await expect(bars).toContainText('Tax');
	await expect(bars).toContainText('Travel');

	// Edit it; its category is offered next time.
	await page.getByRole('link', { name: /Ferry ticket/ }).click();
	await expect(page.getByRole('radio', { name: 'Travel' })).toBeChecked();
	await page.getByLabel('Amount').fill('50');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('€148.50')).toBeVisible();

	// More shows the year's total.
	await page.goto(`${v}/more`);
	await expect(page.getByRole('main').getByRole('link', { name: /^Costs/ })).toContainText(
		`€148.50 in ${year}`
	);

	// Delete the tax.
	await page.goto(`${v}/costs`);
	await page.getByRole('link', { name: /Road tax/ }).click();
	page.once('dialog', (d) => void d.accept());
	await page.getByRole('button', { name: 'Delete this cost' }).click();
	await expect(page).toHaveURL(/\/costs$/);
	await expect(page.getByText('€50.00').first()).toBeVisible();
	await expect(page.getByRole('link', { name: /Road tax/ })).toHaveCount(0);
});
