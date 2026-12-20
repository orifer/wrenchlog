import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { madeUpPdf } from './helpers';

// The made-up example pack from the docs.
const EXAMPLE = JSON.parse(readFileSync('docs/examples/example.wrenchlog-pack.json', 'utf8')) as {
	documents: { fingerprint: string }[];
};
const asFile = (pack: unknown) => ({
	name: 'example.wrenchlog-pack.json',
	mimeType: 'application/json',
	buffer: Buffer.from(JSON.stringify(pack))
});

async function newVehicle(page: Page, project: string): Promise<string> {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Packs ${project} ${Date.now().toString(36)}`);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return new URL(page.url()).pathname;
}

async function preview(page: Page, v: string, pack: unknown) {
	await page.goto(`${v}/notebook`);
	await page.getByRole('link', { name: 'Import a pack' }).click();
	await page.getByLabel('Pack file').setInputFiles(asFile(pack));
	await page.getByRole('button', { name: 'Preview' }).click();
	await expect(page).toHaveURL(/\/notebook\/import\?pack=/);
}

test('import a pack: preview, choose, import, nothing new the second time', async ({
	page
}, info) => {
	const v = await newVehicle(page, info.project.name);

	// The PDF the pack refers to, uploaded under its fingerprint.
	const pdf = madeUpPdf(60, `pack ${info.project.name}`);
	const pack = structuredClone(EXAMPLE);
	pack.documents[0].fingerprint = createHash('sha256').update(pdf).digest('hex');
	await page.goto(`${v}/documents`);
	await page.getByLabel('PDF file').setInputFiles({
		name: 'made-up.pdf',
		mimeType: 'application/pdf',
		buffer: pdf
	});
	await expect(page.getByText('60 pages')).toBeVisible();
	await page.getByRole('button', { name: 'Upload' }).click();
	await expect(page).toHaveURL(/\/edit\?new=1$/);

	await preview(page, v, pack);
	await expect(page.getByRole('heading', { name: 'Example Roadster 900: basics' })).toBeVisible();
	await expect(page.getByText(/Its printed page numbers will be added too/)).toBeVisible();
	await expect(page.getByLabel('What to do with Engine oil and filter')).toHaveValue('new');
	// Leave the tyre pressures out.
	await page.getByRole('checkbox', { name: /Tyre pressures/ }).uncheck();
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByRole('status')).toContainText('5 blocks added, 0 updated');
	await expect(page.getByRole('status')).toContainText('1 added');

	// In the notebook: the steps show the value, the manual page opens at the printed page.
	await page.getByRole('link', { name: 'Open the notebook' }).click();
	await expect(page.getByText('Tyre pressures')).toHaveCount(0);
	await page
		.getByRole('link', { name: /^Oil and filter change/ })
		.first()
		.click();
	await expect(page.getByText('tighten the drain plug to 30 Nm')).toBeVisible();
	await page.goto(`${v}/notebook`);
	// The manual page block (titled like the steps) opens the viewer at PDF page 13, printed 1.9.
	await page.locator('a[href*="page=13&block="]').first().click();
	await expect(page.locator('canvas')).toHaveAttribute('aria-label', 'Page 13 of 60');

	// Again: the left-out block is offered, everything else is up to date.
	await preview(page, v, pack);
	await expect(page.getByRole('checkbox', { name: /Tyre pressures/ })).toBeChecked();
	await expect(page.getByText('5 blocks already up to date')).toBeVisible();
	await page.getByRole('button', { name: 'Cancel' }).click();
	await expect(page).toHaveURL(`${v}/notebook`);
});

test('a pack without its PDF leaves manual pages out; packs are refused at the garage', async ({
	page
}, info) => {
	const v = await newVehicle(page, info.project.name);
	await preview(page, v, EXAMPLE);
	await expect(page.getByText(/so its manual pages are left out/)).toBeVisible();
	await expect(page.getByText(/Opens “Example Roadster service manual”/)).toBeVisible();

	// Broken packs say what's wrong.
	await page.goto(`${v}/notebook/import`);
	await page
		.getByLabel('Pack file')
		.setInputFiles(asFile({ format: 'wrenchlog-pack', formatVersion: 1 }));
	await page.getByRole('button', { name: 'Preview' }).click();
	await expect(page.getByRole('alert')).toContainText("The pack can't be read");

	await page.goto('/garage/new');
	await page.getByLabel('Wrenchlog file', { exact: true }).setInputFiles(asFile(EXAMPLE));
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByText(/This is a pack, not a vehicle/)).toBeVisible();
});

test('a pack task links to your task with the same name by default', async ({ page }, info) => {
	const v = await newVehicle(page, info.project.name);
	await page.goto(`${v}/tasks/new`);
	await page.getByLabel('Name').fill('engine oil and filter');
	await page.getByLabel('Every', { exact: true }).fill('6000');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).not.toHaveURL(/\/tasks\/new/);

	// Arriving from the upload form, as people do.
	await preview(page, v, EXAMPLE);
	const menu = page.getByLabel('What to do with Engine oil and filter');
	await expect(menu.locator('option:checked')).toHaveText("It's my task “engine oil and filter”");
	const useInterval = page.getByRole('checkbox', { name: /Use the pack's interval/ });
	await expect(useInterval).toBeVisible();
	await menu.selectOption('new');
	await expect(useInterval).toBeHidden();
	await menu.selectOption({ label: "It's my task “engine oil and filter”" });
	await expect(useInterval).toBeVisible();
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByRole('status')).toContainText('0 added, 1 linked to yours');
});

test('a pack task suggests your task when the names mostly match', async ({ page }, info) => {
	const v = await newVehicle(page, info.project.name);
	await page.goto(`${v}/tasks/new`);
	await page.getByLabel('Name').fill('Engine oil and filter – renew');
	await page.getByLabel('Every', { exact: true }).fill('6000');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).not.toHaveURL(/\/tasks\/new/);

	await preview(page, v, EXAMPLE);
	const menu = page.getByLabel('What to do with Engine oil and filter');
	await expect(menu.locator('option:checked')).toHaveText(
		"It's my task “Engine oil and filter – renew”"
	);
	await expect(page.getByText(/Picked because the names are alike/)).toBeVisible();
	await menu.selectOption('new');
	await expect(page.getByText(/Picked because the names are alike/)).toBeHidden();
});

test('a new vehicle can start from the starter schedule, taking only some tasks', async ({
	page
}, info) => {
	const v = await newVehicle(page, info.project.name);
	await expect(page.getByRole('heading', { name: 'No tasks yet' })).toBeVisible();
	await page.getByRole('button', { name: 'Use the starter schedule' }).click();
	await expect(page).toHaveURL(/\/notebook\/import\?pack=/);
	await expect(page.getByRole('heading', { name: 'Starter schedule: motorcycle' })).toBeVisible();

	// Leave the fork oil out.
	await page.getByLabel('What to do with Fork oil').selectOption('skip');
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByRole('status')).toContainText('13 added');
	await expect(page.getByRole('status')).not.toContainText('blocks');
	await page.getByRole('link', { name: "See what's due" }).click();
	await expect(page).toHaveURL(new RegExp(`${v}$`));
	await expect(page.getByRole('heading', { name: 'No tasks yet' })).toHaveCount(0);

	await page.goto(`${v}/tasks`);
	await expect(page.getByRole('link', { name: /Chain: clean and lube/ })).toBeVisible();
	await expect(page.getByRole('link', { name: /Fork oil/ })).toHaveCount(0);
});

test('a vehicle of another kind is offered both starters', async ({ page }, info) => {
	await page.goto('/garage/new');
	await page.getByRole('radio', { name: 'Other' }).check();
	await page.getByLabel('Name').fill(`Starters ${info.project.name} ${Date.now().toString(36)}`);
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	await expect(page.getByRole('button', { name: 'Motorcycle starter' })).toBeVisible();
	await page.getByRole('button', { name: 'Car starter' }).click();
	await expect(page.getByRole('heading', { name: 'Starter schedule: car' })).toBeVisible();
});

test('make a pack from a vehicle and import it into another', async ({ page }, info) => {
	const from = await newVehicle(page, info.project.name);
	await preview(page, from, EXAMPLE);
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByRole('status')).toContainText('blocks added');

	await page.goto(`${from}/more`);
	await page.getByRole('link', { name: /Make a pack/ }).click();
	await expect(page.getByRole('heading', { name: 'Make a pack' })).toBeVisible();
	await expect(page.getByText(/Stays here/)).toBeVisible();
	await page.getByLabel('Name').fill('Made-up Roadster pack');
	await page.getByLabel('Description (optional)').fill('For the made-up roadster.');
	const [download] = await Promise.all([
		page.waitForEvent('download'),
		page.getByRole('button', { name: 'Download the pack' }).click()
	]);
	expect(download.suggestedFilename()).toBe('made-up-roadster-pack.wrenchlog-pack.json');
	const made = JSON.parse(readFileSync(await download.path(), 'utf8')) as {
		pack: { id: string; name: string; description: string };
		tasks: unknown[];
		vehicle?: unknown;
		history?: unknown;
	};
	expect(made.pack).toMatchObject({
		id: 'made-up-roadster-pack',
		name: 'Made-up Roadster pack',
		description: 'For the made-up roadster.'
	});
	expect(made.tasks.length).toBeGreaterThan(0);
	expect(made.vehicle).toBeUndefined();
	expect(made.history).toBeUndefined();

	// Another owner imports it.
	const to = await newVehicle(page, info.project.name);
	await preview(page, to, made);
	await expect(page.getByRole('heading', { name: 'Made-up Roadster pack' })).toBeVisible();
	await page.getByRole('button', { name: 'Import' }).click();
	await expect(page.getByRole('status')).toContainText('blocks added');
});
