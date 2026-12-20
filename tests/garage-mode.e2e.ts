import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { madeUpPdf } from './helpers';

// The made-up example pack from the docs.
const EXAMPLE = JSON.parse(readFileSync('docs/examples/example.wrenchlog-pack.json', 'utf8')) as {
	documents: { fingerprint: string }[];
};

test('garage mode: one step at a time, values written out, the manual and back', async ({
	page
}, info) => {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Garage ${info.project.name} ${Date.now().toString(36)}`);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;

	// The manual the steps come from, then the pack.
	const pdf = madeUpPdf(20, `garage ${info.project.name}`);
	const pack = structuredClone(EXAMPLE);
	pack.documents[0].fingerprint = createHash('sha256').update(pdf).digest('hex');
	await page.goto(`${v}/documents`);
	await page.getByLabel('PDF file').setInputFiles({
		name: 'made-up.pdf',
		mimeType: 'application/pdf',
		buffer: pdf
	});
	await page.getByRole('button', { name: 'Upload' }).click();
	await expect(page).toHaveURL(/\/edit\?new=1$/);
	await page.goto(`${v}/notebook/import`);
	await page.getByLabel('Pack file').setInputFiles({
		name: 'example.wrenchlog-pack.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(pack))
	});
	await page.getByRole('button', { name: 'Preview' }).click();
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByRole('status')).toContainText('blocks added');

	await page.goto(`${v}/notebook`);
	await page
		.getByRole('link', { name: /^Oil and filter change/ })
		.first()
		.click();
	await page.getByRole('link', { name: /Garage mode/ }).click();
	await expect(page.getByText('Step 1 of 4', { exact: true })).toBeVisible();
	await expect(page.getByText('Warm the engine, then stop it')).toBeVisible();

	// Next and back, and the step stays in the address.
	await page.getByRole('link', { name: 'Next' }).click();
	await page.getByRole('link', { name: 'Next' }).click();
	await expect(page).toHaveURL(/garage\?step=3$/);
	await expect(page.getByText('Step 3 of 4', { exact: true })).toBeVisible();
	const values = page.getByRole('list').filter({ hasText: 'Sump drain plug' });
	await expect(values.getByText('30 Nm')).toBeVisible();
	await page.reload();
	await expect(page.getByText('Step 3 of 4', { exact: true })).toBeVisible();

	// The manual page, and back to the same step.
	await page.getByRole('link', { name: /^Manual:/ }).click();
	await expect(page.locator('canvas')).toHaveAttribute('aria-label', 'Page 13 of 20');
	await page.getByRole('link', { name: 'Back' }).click();
	await expect(page).toHaveURL(/garage\?step=3$/);

	// Both oil amounts on the last step; Done goes back to the block.
	await page.getByRole('link', { name: 'Next' }).click();
	await expect(page.getByText('with filter', { exact: true })).toBeVisible();
	await expect(page.getByText('without filter', { exact: true })).toBeVisible();
	await page.getByRole('link', { name: 'Done' }).click();
	await expect(page).toHaveURL(/\/notebook\/[^/]+$/);

	// A block that isn't steps has no garage mode.
	expect((await page.request.get(`${v}/notebook/drain-plug-torque/garage`)).status()).toBe(404);
});
