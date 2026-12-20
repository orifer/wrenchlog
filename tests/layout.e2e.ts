import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// The phone keeps its tab bar at the bottom; a desktop gets a side navigation, the road
// and the systems side by side, and the notebook listed beside a block. Made-up data only.

test('the layout fits the screen: tabs at the bottom or down the side', async ({ page }, info) => {
	const desktop = info.project.name === 'desktop';
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Layout ${info.project.name} ${Date.now().toString(36)}`);
	await page.getByLabel('Odometer now').fill('10,000');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;
	// The made-up example pack: tasks and notebook blocks.
	await page.goto(`${v}/notebook/import`);
	await page.getByLabel('Pack file').setInputFiles({
		name: 'example.wrenchlog-pack.json',
		mimeType: 'application/json',
		buffer: readFileSync('docs/examples/example.wrenchlog-pack.json')
	});
	await page.getByRole('button', { name: 'Preview' }).click();
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByRole('status')).toContainText('blocks added');
	await page.goto(v);
	await expect(page.getByRole('navigation', { name: /sections$/ })).toBeVisible();

	// The tabs: in a row on a phone, in a column on a desktop.
	const tabs = page.getByRole('navigation', { name: /sections$/ });
	const status = await tabs.getByRole('link', { name: /^Status/ }).boundingBox();
	const history = await tabs.getByRole('link', { name: 'History' }).boundingBox();
	if (!status || !history) throw new Error('The tabs are not on the screen');
	if (desktop) {
		expect(history.y).toBeGreaterThan(status.y);
		expect(history.x).toBe(status.x);
		await expect(page.getByRole('link', { name: 'Log service' })).toContainText('Log service');
	} else {
		expect(history.x).toBeGreaterThan(status.x);
		expect(history.y).toBe(status.y);
	}
	await expect(tabs.getByRole('link', { name: /^Status/ })).toHaveAttribute('aria-current', 'page');

	// The current tab is marked in the page as the server sends it, before any script runs.
	const sent = await (await page.request.get(`${v}/history`)).text();
	expect(sent).toMatch(/aria-current="page"[^>]*>\s*History/);

	// Status: one view at a time on a phone, both on a desktop.
	if (desktop) {
		await expect(page.getByRole('heading', { name: 'Systems' })).toBeVisible();
		await expect(page.getByRole('navigation', { name: 'Status view' })).toBeHidden();
	} else {
		await expect(page.getByRole('navigation', { name: 'Status view' })).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Systems' })).toBeHidden();
	}

	// A block: the rest of the notebook beside it on a desktop.
	await page.goto(`${v}/notebook`);
	await page.getByRole('link', { name: /Oil and filter change/ }).click();
	await expect(page.getByRole('heading', { name: 'Oil and filter change' })).toBeVisible();
	const list = page.getByRole('navigation', { name: 'All blocks' });
	if (desktop) {
		await expect(list.getByRole('link', { name: 'Oil and filter change' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		await list.getByRole('link', { name: 'Tyre pressures' }).click();
		await expect(page.getByRole('heading', { name: 'Tyre pressures' })).toBeVisible();
		await expect(list.getByRole('link', { name: 'Tyre pressures' })).toHaveAttribute(
			'aria-current',
			'page'
		);
	} else {
		await expect(list).toBeHidden();
	}

	// A sub-page's header sits in the same column as its content.
	await page.goto(`${v}/costs`);
	const back = await page.getByRole('link', { name: 'Back', exact: true }).boundingBox();
	const main = await page.getByRole('main').boundingBox();
	if (!back || !main) throw new Error('The page is not on the screen');
	expect(Math.abs(back.x - main.x)).toBeLessThan(24);
});
