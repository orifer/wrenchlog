import { expect, test, type Page } from '@playwright/test';
import { toast } from './helpers';

// Made-up data only. Phone and desktop run at once, so each test makes its own vehicle.

async function newVehicle(page: Page, prefix: string, project: string): Promise<string> {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`${prefix} ${project} ${Date.now().toString(36)}`);
	await page.getByLabel('Odometer now').fill('10,000');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return new URL(page.url()).pathname;
}

test('blocks: a value, steps that show it, a task link and search', async ({ page }, info) => {
	const v = await newVehicle(page, 'Notes', info.project.name);

	// A task to link to.
	await page.goto(`${v}/tasks/new`);
	await page.getByLabel('Name').fill('Rear wheel – check bearings');
	await page.getByLabel('Every', { exact: true }).fill('10000');
	await page.getByRole('button', { name: 'Save', exact: true }).click();

	// Empty notebook, from its tab.
	await page.goto(v);
	await page.getByRole('link', { name: 'Notebook' }).click();
	await expect(page.getByRole('heading', { name: 'Nothing here yet' })).toBeVisible();

	// A value, in a new section, pinned.
	await page.getByRole('link', { name: '+ Add block' }).click();
	await page.getByRole('link', { name: /^Value/ }).click();
	await page.getByLabel('Title').fill('Rear spindle nut');
	await page.getByLabel('Value', { exact: true }).fill('110');
	await page.getByLabel('Unit (optional)').fill('Nm');
	await page.getByLabel('Section').selectOption({ label: 'New section…' });
	await page.getByLabel('New section name').fill('Wheels');
	await page.getByLabel(/Pin it/).check();
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('heading', { name: 'Rear spindle nut' })).toBeVisible();
	await expect(page.getByText('110 Nm')).toBeVisible();

	// Steps that show the value, linked to the task.
	await page.goto(`${v}/notebook/new/steps`);
	await page.getByLabel('Title').fill('Rear wheel – remove and refit');
	await page.getByLabel('Steps').fill('Bike on the paddock stand\nTighten the spindle nut to ');
	await page.getByLabel('Insert a value').selectOption({ label: 'Rear spindle nut (110 Nm)' });
	await page.getByRole('button', { name: 'Insert' }).click();
	await page.getByLabel('Section').selectOption({ label: 'Wheels' });
	await page.getByText(/Linked tasks/).click();
	await page.getByLabel('Rear wheel – check bearings').check();
	await page.getByRole('button', { name: 'Save' }).click();
	const steps = page.getByRole('main');
	await expect(
		steps.getByRole('listitem').filter({ hasText: 'Tighten the spindle nut to 110 Nm' })
	).toBeVisible();
	await expect(steps.getByRole('link', { name: 'Rear wheel – check bearings' })).toBeVisible();

	// Fixing the value fixes the steps.
	await steps.getByRole('link', { name: '110 Nm' }).click();
	await expect(page.getByRole('link', { name: 'Rear wheel – remove and refit' })).toBeVisible();
	await page.getByRole('link', { name: 'Edit' }).click();
	await page.getByLabel('Value', { exact: true }).fill('115');
	await page.getByRole('button', { name: 'Save' }).click();
	await page
		.getByRole('region', { name: 'Used in' })
		.getByRole('link', { name: 'Rear wheel – remove and refit' })
		.click();
	await expect(page.getByText('Tighten the spindle nut to 115 Nm')).toBeVisible();

	// The task shows its block.
	await page.getByRole('link', { name: 'Rear wheel – check bearings' }).click();
	await expect(page.getByRole('heading', { name: 'From the notebook' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Rear wheel – remove and refit' })).toBeVisible();

	// The notebook: pinned first, filtered by section, searched.
	await page.goto(`${v}/notebook`);
	const cards = page.getByRole('article');
	await expect(cards.first()).toContainText('Rear spindle nut');
	await page.getByRole('link', { name: 'Pinned' }).click();
	await expect(cards).toHaveCount(1);
	await page.getByRole('link', { name: 'Wheels' }).click();
	await expect(cards).toHaveCount(2);

	await page.getByRole('searchbox').fill('SPINDLE nut');
	await page.getByRole('searchbox').press('Enter');
	await expect(page.getByText('2 found')).toBeVisible();
	await page.getByRole('searchbox').fill('bearings');
	await page.getByRole('searchbox').press('Enter');
	await expect(page.getByRole('region', { name: 'Tasks' }).getByRole('link')).toHaveText(
		'Rear wheel – check bearings'
	);

	// Search from any tab: the header's button opens the notebook ready to type.
	await page.goto(`${v}/history`);
	await page.getByRole('link', { name: 'Search', exact: true }).click();
	await expect(page.getByRole('searchbox')).toBeFocused();
	// The notebook has its own field, so no second one in the header.
	await expect(page.getByRole('link', { name: 'Search', exact: true })).toHaveCount(0);
	// Search and add share a row: the first block starts high on the screen.
	const top = await cards.first().boundingBox();
	expect(top!.y).toBeLessThan(260);
	for (const name of ['Sections', 'Import a pack']) {
		const box = await page.getByRole('link', { name, exact: true }).boundingBox();
		expect(box!.height).toBeGreaterThanOrEqual(44);
	}

	// Deleting the value writes it into the steps.
	await page.goto(`${v}/notebook`);
	await page.getByRole('link', { name: 'Rear spindle nut' }).click();
	page.once('dialog', (d) => d.accept());
	await page.getByLabel('More actions').click();
	await page.getByRole('button', { name: 'Delete block' }).click();
	await expect(page).toHaveURL(new RegExp(`${v}/notebook$`));
	await page.getByRole('link', { name: 'Rear wheel – remove and refit' }).click();
	await expect(page.getByText('Tighten the spindle nut to 115 Nm')).toBeVisible();
	await expect(page.getByRole('link', { name: '115 Nm' })).toHaveCount(0);
});

test('a checklist keeps its ticks, a table reads pasted rows', async ({ page }, info) => {
	const v = await newVehicle(page, 'Lists', info.project.name);

	await page.goto(`${v}/notebook/new/checklist`);
	await page.getByLabel('Title').fill('Tyre change kit');
	await page.getByLabel('Items').fill('Paddock stand\nTorque wrench\nGloves');
	await page.getByRole('button', { name: 'Save' }).click();
	await page.getByRole('checkbox', { name: 'Torque wrench' }).click();
	await expect(page.getByRole('checkbox', { name: 'Torque wrench' })).toHaveAttribute(
		'aria-checked',
		'true'
	);
	await page.reload();
	await expect(page.getByRole('checkbox', { name: 'Torque wrench' })).toHaveAttribute(
		'aria-checked',
		'true'
	);
	await page.getByRole('button', { name: 'Untick all' }).click();
	await expect(page.getByRole('checkbox', { name: 'Torque wrench' })).toHaveAttribute(
		'aria-checked',
		'false'
	);

	await page.goto(`${v}/notebook/new/table`);
	await page.getByLabel('Title').fill('Tyre pressure (bar, cold)');
	await page.getByLabel('Table').fill('Season\tFront\tRear\nSummer\t2.3\t2.6\nWinter\t2.4\t2.7');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('columnheader', { name: 'Rear' })).toBeVisible();
	await expect(page.getByRole('row', { name: /Winter/ })).toContainText('2.7');

	// Required fields are explained.
	await page.goto(`${v}/notebook/new/value`);
	await page.getByLabel('Title').fill('No value yet');
	await page.getByLabel('Value', { exact: true }).evaluate((el) => el.removeAttribute('required'));
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('Enter a value')).toBeVisible();
});

test('sections: rename and delete keeps the blocks', async ({ page }, info) => {
	const v = await newVehicle(page, 'Sections', info.project.name);
	await page.goto(`${v}/notebook/sections`);
	await page.getByLabel('New section').fill('Brakes');
	await page.getByRole('button', { name: 'Add' }).click();
	await expect(page.getByLabel(/^Name\s·\s0 blocks/)).toHaveValue('Brakes');

	await page.goto(`${v}/notebook/new/note`);
	await page.getByLabel('Note', { exact: true }).fill('Front pads look thin');
	await page.getByLabel('Section').selectOption({ label: 'Brakes' });
	await page.getByRole('button', { name: 'Save' }).click();

	await page.goto(`${v}/notebook/sections`);
	page.once('dialog', (d) => d.accept());
	await page.getByRole('button', { name: 'Delete Brakes' }).click();
	await expect(toast(page)).toContainText('blocks are kept');
	await page.goto(`${v}/notebook`);
	await expect(page.getByRole('article')).toContainText('Front pads look thin');
});

test('a block page: pin as a toggle, moves under the ⋯ menu', async ({ page }, info) => {
	const v = await newVehicle(page, 'Block menu', info.project.name);
	for (const text of ['First made-up note', 'Second made-up note']) {
		await page.goto(`${v}/notebook/new/note`);
		await page.getByLabel('Note', { exact: true }).fill(text);
		await page.getByRole('button', { name: 'Save' }).click();
		// Saved: the new block's own page.
		await expect(page).toHaveURL(new RegExp(`${v}/notebook/[0-9a-f-]+$`));
	}

	const pin = page.getByRole('button', { name: 'Pinned to the top' });
	await expect(pin).toHaveAttribute('aria-pressed', 'false');
	await pin.click();
	await expect(pin).toHaveAttribute('aria-pressed', 'true');

	await page.getByLabel('More actions').click();
	await expect(page.getByRole('button', { name: 'Move down' })).toBeDisabled();
	await page.getByRole('button', { name: 'Move up' }).click();
	await page.getByLabel('More actions').click();
	await expect(page.getByRole('button', { name: 'Move up' })).toBeDisabled();
});
