import { expect, test, type Page, type TestInfo } from '@playwright/test';

// Phone and desktop run at the same time on one data folder, so every test
// works on its own vehicle with a unique name. Made-up data only.

async function addVehicle(page: Page, info: TestInfo, label: string): Promise<string> {
	const name = `${label} ${info.project.name} ${Date.now().toString(36)}`;
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(name);
	await page.getByLabel('Odometer now').fill('10,000');
	await page.getByLabel('Roughly how far per year').fill('3650');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	return name;
}

async function addTask(
	page: Page,
	base: string,
	task: { name: string; group?: string; newGroup?: string; km?: string; lastKm?: string }
) {
	await page.goto(`${base}/tasks/new`);
	await page.getByLabel('Name').fill(task.name);
	if (task.newGroup) {
		await page.getByLabel('Group').selectOption('__new');
		await page.getByLabel('New group name').fill(task.newGroup);
	} else if (task.group) {
		await page.getByLabel('Group').selectOption({ label: task.group });
	}
	if (task.km) await page.getByLabel('Every', { exact: true }).fill(task.km);
	if (task.lastKm) await page.locator('input[name=baselineKm]').fill(task.lastKm);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).toHaveURL(/\/tasks$/);
}

test('tasks, the road ahead, a job card and the history', async ({ page }, info) => {
	await addVehicle(page, info, 'Road');
	const base = new URL(page.url()).pathname;
	await expect(page.getByRole('heading', { name: 'No tasks yet' })).toBeVisible();

	// 500 km past due, 100 km left (due soon), and far ahead.
	await addTask(page, base, {
		name: 'Oil – renew',
		newGroup: 'Engine',
		km: '1000',
		lastKm: '8500'
	});
	await addTask(page, base, { name: 'Chain – lube', group: 'Engine', km: '1000', lastKm: '9100' });
	await addTask(page, base, { name: 'Coolant – renew', km: '20000', lastKm: '9000' });

	await page.goto(base);
	const behind = page.getByRole('region', { name: /Behind you/ });
	await expect(behind).toContainText('Behind you · 1');
	await expect(behind).toContainText('Oil – renew +500 km');
	await expect(page.getByRole('link', { name: /Status\s*1 overdue/ })).toBeVisible();
	const road = page.getByRole('region', { name: 'The road ahead' });
	await expect(road.getByText('Chain – lube')).toBeVisible();
	await expect(road.getByText('Coolant – renew')).toBeVisible();

	// A phone switches between the two; a desktop shows the systems beside the road.
	if (info.project.name === 'desktop') {
		await expect(page.getByRole('heading', { name: 'Systems' })).toBeVisible();
		await expect(page.getByRole('navigation', { name: 'Status view' })).toBeHidden();
	} else {
		await page.getByRole('link', { name: 'Systems' }).click();
	}
	await expect(page.getByRole('link', { name: /Engine.*Oil – renew overdue/ })).toBeVisible();

	// The job card ticks the due tasks; saving clears them.
	await page.getByRole('link', { name: 'Log service' }).click();
	await expect(page.getByRole('checkbox', { name: /Oil – renew/ })).toBeChecked();
	await expect(page.getByRole('checkbox', { name: /Chain – lube/ })).toBeChecked();
	await page.getByText('Other tasks · 1').click();
	await expect(page.getByRole('checkbox', { name: /Coolant – renew/ })).not.toBeChecked();
	await page.getByLabel('Cost').fill('48,80');
	await page.getByLabel('DIY').check();
	await page.getByRole('button', { name: 'Save · updates 2 tasks' }).click();
	await expect(page).toHaveURL(new RegExp(`${base}$`));
	await expect(page.getByRole('region', { name: /Behind you/ })).toHaveCount(0);

	await page.getByRole('link', { name: 'History' }).click();
	await expect(
		page.getByRole('link', { name: /Oil – renew, Chain – lube.*DIY · €48\.80/ })
	).toBeVisible();
	await expect(page.getByText('Odometer reading')).toBeVisible();
});

test('odometer readings only go up', async ({ page }, info) => {
	await addVehicle(page, info, 'Km');
	const base = new URL(page.url()).pathname;

	// Update km opens as a sheet over the tab, which stays where it is.
	await page.waitForLoadState('networkidle');
	await page.getByRole('link', { name: 'Update km' }).click();
	await expect(page.getByRole('dialog', { name: 'Update km' })).toBeVisible();
	await expect(page).toHaveURL(new RegExp(`${base}$`));
	await page.getByLabel('Odometer').fill('9000');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText(/lower than 10,000 km/)).toBeVisible();
	await expect(page.getByRole('link', { name: 'Open that entry' })).toHaveAttribute(
		'href',
		`${base}/history?show=odometer`
	);

	// An extra digit is questioned, and saved once confirmed.
	await page.getByLabel('Odometer').fill('102500');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText(/far more than usual/)).toBeVisible();
	await page.getByLabel('Odometer').fill('10 250');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(new RegExp(`${base}$`));
	await expect(page.getByText('10,250 km')).toBeVisible();

	await page.getByRole('link', { name: 'Update km' }).click();
	await page.getByLabel('Odometer').fill('102500');
	await page.getByRole('button', { name: 'Save' }).click();
	await page.getByLabel('Yes, 102,500 km is right').check();
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(new RegExp(`${base}$`));
	await expect(page.getByText('102,500 km')).toBeVisible();
	await expect(page.getByRole('dialog')).toBeHidden();

	// Escape closes it without saving; the page of its own still works.
	await page.getByRole('link', { name: 'Update km' }).click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();
	await page.goto(`${base}/km`);
	await expect(page.getByRole('heading', { name: 'Update km' })).toBeVisible();
});

test('a task shows both limits and which comes first', async ({ page }, info) => {
	await addVehicle(page, info, 'Detail');
	const base = new URL(page.url()).pathname;
	await page.goto(`${base}/tasks/new`);
	await page.getByLabel('Name').fill('Brake fluid – renew');
	await page.getByLabel('Every', { exact: true }).fill('20000');
	await page.getByLabel('Or every').fill('24');
	await page.locator('input[name=baselineKm]').fill('9000');
	await page.locator('input[name=baselineDate]').fill('2020-01-01');
	await page.getByRole('button', { name: 'Save', exact: true }).click();

	await page.getByRole('link', { name: /Brake fluid – renew/ }).click();
	await expect(page.getByRole('heading', { name: 'Brake fluid – renew' })).toBeVisible();
	await expect(page.getByText(/^Overdue by/)).toBeVisible();
	const limits = page.getByRole('region', { name: 'Limits' });
	await expect(limits).toContainText('By time');
	await expect(limits).toContainText('Comes first');
	await expect(limits).toContainText('Every 20,000 km');
	await expect(limits).toContainText('Every 2 years');

	// Mark as done opens the job card with only this task ticked.
	await page.getByRole('link', { name: 'Mark as done' }).click();
	await expect(page.getByRole('checkbox', { name: /Brake fluid – renew/ })).toBeChecked();
	await expect(page.getByRole('button', { name: 'Save · updates 1 task' })).toBeVisible();
});

test('a laid-up vehicle: the km start counting after the lay-up', async ({ page }, info) => {
	const name = await addVehicle(page, info, 'Winter');
	const base = new URL(page.url()).pathname;
	// 10 km a day; 400 km left, so 40 days away.
	await addTask(page, base, { name: 'Air filter – clean', km: '1000', lastKm: '9400' });
	await page.goto(base);
	const road = page.getByRole('main');
	await expect(road.getByText('in 40 days')).toBeVisible();
	await expect(page.locator('.vehicle-header')).toContainText('km/month');

	// Laid up for 10 more days: the same 400 km, 10 days later.
	const until = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
	await page.goto(`${base}/edit`);
	await page.getByLabel('Laid up until (optional)').fill(until);
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).not.toHaveURL(/\/edit$/);
	await page.goto(base);
	await expect(page.locator('.vehicle-header')).toContainText('laid up until');
	await expect(page.locator('.vehicle-header')).not.toContainText('km/month');
	await expect(road.getByText(/^Laid up until .*: no riding is expected/)).toBeVisible();
	await expect(road.getByText(/^in (49|50|51) days$/)).toBeVisible();
	await page.goto('/garage');
	await expect(page.getByRole('article').filter({ hasText: name })).toContainText('laid up until');

	// A date that has passed changes nothing.
	await page.goto(`${base}/edit`);
	await page.getByLabel('Laid up until (optional)').fill('2020-01-01');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).not.toHaveURL(/\/edit$/);
	await page.goto(base);
	await expect(page.locator('.vehicle-header')).toContainText('km/month');
	await expect(road.getByText('in 40 days')).toBeVisible();
});

test('archive, restore and delete a vehicle', async ({ page }, info) => {
	const name = await addVehicle(page, info, 'Old');

	await page.getByRole('link', { name: 'More' }).click();
	page.once('dialog', (d) => d.accept());
	await page.getByRole('button', { name: /Archive vehicle/ }).click();
	await expect(page).toHaveURL(/\/garage$/);
	const archived = page.getByRole('region', { name: /Archived/ });
	await expect(archived.getByRole('link', { name })).toBeVisible();

	await archived
		.locator('div', { has: page.getByRole('link', { name }) })
		.first()
		.getByRole('button', { name: 'Restore' })
		.click();
	await expect(page.getByRole('heading', { name })).toBeVisible();

	await page
		.getByRole('link', { name: new RegExp(name) })
		.first()
		.click();
	await page.getByRole('link', { name: 'More' }).click();
	await page.getByRole('link', { name: /Delete vehicle/ }).click();
	await page.getByLabel(/to confirm/).fill('not the name');
	await page.getByRole('button', { name: 'Delete for good' }).click();
	await expect(page.getByText('Type the vehicle name exactly to confirm')).toBeVisible();
	await page.getByLabel(/to confirm/).fill(name);
	await page.getByRole('button', { name: 'Delete for good' }).click();
	await expect(page).toHaveURL(/\/garage$/);
	await expect(page.getByRole('heading', { name })).toHaveCount(0);
});

test('a service needs the odometer when a ticked task is due by km', async ({ page }, info) => {
	await addVehicle(page, info, 'Needs km');
	const base = new URL(page.url()).pathname;
	await addTask(page, base, { name: 'Oil – renew', km: '1000', lastKm: '8500' });

	await page.goto(`${base}/log`);
	await page.getByLabel('Odometer').fill('');
	await page.getByRole('button', { name: /^Save/ }).click();
	await expect(
		page.getByText('Enter the odometer: “Oil – renew” is due by distance')
	).toBeVisible();
});

test('moving between tabs shows changes made on another device', async ({
	page,
	browser
}, info) => {
	await addVehicle(page, info, 'Two devices');
	const base = new URL(page.url()).pathname;

	const other = await browser.newPage({ storageState: 'test-results/.auth/state.json' });
	await other.goto(`${base}/km`);
	await other.getByLabel('Odometer').fill('10,321');
	await other.getByRole('button', { name: 'Save' }).click();
	await expect(other).toHaveURL(new RegExp(`${base}$`));
	await other.close();

	await page.getByRole('link', { name: 'History' }).click();
	await page.getByRole('link', { name: /^Status/ }).click();
	await expect(page).toHaveURL(new RegExp(`${base}$`));
	await expect(page.getByRole('banner')).toContainText('10,321 km');
});

test('a colour tells the vehicle apart, in the garage and beside its name', async ({
	page
}, info) => {
	await addVehicle(page, info, 'Colour');
	const base = new URL(page.url()).pathname;
	await page.goto(`${base}/edit`);
	await expect(page.getByRole('radio', { name: 'No colour' })).toBeChecked();
	await page.getByRole('radio', { name: 'Teal' }).check({ force: true });
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.locator('.toast')).toHaveText('Saved');
	await page.goto(base);
	await expect(page.getByRole('banner').locator('.colour')).toBeVisible();
	await page.goto(`${base}/edit`);
	await expect(page.getByRole('radio', { name: 'Teal' })).toBeChecked();
});
