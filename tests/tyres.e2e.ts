import { expect, test } from '@playwright/test';

// Made-up example data only.
test('tyres and battery: fit, age warning, replace, readings', async ({ page }, info) => {
	const vehicleName = `Tyres ${info.project.name} ${Date.now().toString(36)}`;
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(vehicleName);
	await page.getByLabel('Odometer now').fill('20000');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;

	await page.goto(`${v}/more`);
	await page.getByRole('link', { name: /Tyres & battery/ }).click();
	await expect(page.getByText('No tyres yet.')).toBeVisible();
	// The links beside the headings are as tall as buttons.
	for (const name of ['Fit a set', '+ Fit a battery']) {
		const box = await page.getByRole('link', { name, exact: true }).boundingBox();
		expect(box!.height).toBeGreaterThanOrEqual(44);
	}

	// An old rear tyre, fitted at 15,000 km.
	await page.getByRole('link', { name: '+ Fit a tyre' }).click();
	await page.waitForLoadState('networkidle');
	await page.getByRole('radio', { name: 'Rear' }).check();
	await page.getByLabel('Brand (optional)').fill('Acme');
	await page.getByLabel('Model (optional)').fill('Grip 2');
	await page.getByLabel('DOT date (optional)').fill('DOT XY12 3418');
	await page.getByLabel('Fitted on (optional)').fill('2024-04-01');
	await page.getByLabel('At (optional)').fill('15000');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(/\/tyres$/);
	const tyres = page.getByRole('region', { name: 'Tyres' });
	await expect(tyres.getByText('Acme Grip 2')).toBeVisible();
	await expect(tyres.getByText('5,000 km on it')).toBeVisible();
	await expect(tyres.getByText(/check the sidewalls/)).toBeVisible();

	// Status and the garage say so too, in the due-soon colour: check it.
	await page.goto(v);
	const parts = page.getByRole('region', { name: /Tyres & battery/ });
	await expect(parts.getByRole('link', { name: /Rear tyre · \d+ years old/ })).toHaveClass(/soon/);
	await page.goto('/garage');
	const card = page.getByRole('article').filter({ hasText: vehicleName });
	await expect(card.getByText('Rear tyre: check')).toHaveClass(/soon/);
	await page.goto(`${v}/tyres`);

	// A bad DOT code is refused.
	await page.getByRole('link', { name: '+ Fit a tyre' }).click();
	await page.waitForLoadState('networkidle');
	await page.getByLabel('DOT date (optional)').fill('9924');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('Use the four digits after DOT')).toBeVisible();

	// A new rear tyre takes over; the old one moves to Earlier.
	await page.getByRole('radio', { name: 'Rear' }).check();
	await page.getByLabel('Brand (optional)').fill('Acme');
	await page.getByLabel('Model (optional)').fill('Grip 3');
	await page.getByLabel('DOT date (optional)').fill('0125');
	await page.getByLabel('At (optional)').fill('20000');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(/\/tyres$/);
	await expect(tyres.getByText('Acme Grip 3')).toBeVisible();
	await expect(tyres.getByText(/check the sidewalls/)).toHaveCount(0);
	await expect(page.getByRole('region', { name: 'Earlier' })).toContainText('Rear · Acme Grip 2');

	// Tread depths on the tyre's page: a trend line once there are two.
	await tyres.getByRole('link', { name: /Acme Grip 3/ }).click();
	await page.waitForLoadState('networkidle');
	const treadArea = page.getByRole('region', { name: 'Tread' });
	await treadArea.getByLabel('Depth', { exact: true }).fill('4,8');
	await treadArea.getByLabel('Date').fill('2026-06-01');
	await treadArea.getByRole('button', { name: '+ Add a depth' }).click();
	await expect(treadArea.getByText('4.8 mm', { exact: true })).toBeVisible();
	await expect(treadArea.getByLabel('Depth', { exact: true })).toHaveValue('');
	await treadArea.getByLabel('Depth', { exact: true }).fill('3.6');
	await treadArea.getByLabel('Date').fill('2026-11-01');
	await treadArea.getByRole('button', { name: '+ Add a depth' }).click();
	await expect(
		treadArea.getByRole('img', {
			name: 'Tread from 4.8 mm on 1 Jun 2026 to 3.6 mm on 1 Nov 2026, 2 readings.'
		})
	).toBeVisible();
	await treadArea.getByLabel('Depth', { exact: true }).fill('40');
	await treadArea.getByRole('button', { name: '+ Add a depth' }).click();
	await expect(treadArea.getByText('The depth must be at most 30')).toBeVisible();
	await page.goto(`${v}/tyres`);
	await expect(tyres.getByText('Tread 3.6 mm on 1 Nov 2026')).toBeVisible();

	// A battery with two readings, the last one low.
	await page.getByRole('link', { name: '+ Fit a battery' }).click();
	await page.getByLabel('Model (optional)').fill('Made-up 12 Ah');
	await page.getByRole('button', { name: 'Save' }).click();
	const battery = page.getByRole('region', { name: 'Battery' });
	await battery.getByLabel('Voltage', { exact: true }).fill('12,7');
	await battery.getByLabel('Date').fill('2026-11-01');
	await battery.getByRole('button', { name: '+ Add a reading' }).click();
	await expect(battery.getByText('12.70 V', { exact: true })).toBeVisible();
	await expect(battery.getByLabel('Voltage', { exact: true })).toHaveValue('');
	await battery.getByLabel('Voltage', { exact: true }).fill('12.2');
	await battery.getByRole('button', { name: '+ Add a reading' }).click();
	await expect(battery.getByText('12.20 V', { exact: true })).toBeVisible();
	await expect(battery.getByText(/give it a charge/)).toBeVisible();
	await battery.getByLabel('Voltage', { exact: true }).fill('11.8');
	await battery.getByRole('button', { name: '+ Add a reading' }).click();
	await expect(battery.getByText(/Flat: charge it now/)).toBeVisible();
	await expect(battery.getByRole('img', { name: /^Resting voltage from 12.70 V/ })).toBeVisible();

	// A flat battery is red on Status and the garage.
	await page.goto(v);
	await expect(
		page
			.getByRole('region', { name: /Tyres & battery/ })
			.getByRole('link', { name: /Battery · 11.80 V/ })
	).toHaveClass(/overdue/);
	await page.goto('/garage');
	await expect(card.getByText('Battery flat')).toHaveClass(/overdue/);

	await page.goto(`${v}/more`);
	await expect(page.getByRole('link', { name: /Tyres & battery/ })).toContainText('1 to check');

	// The battery type sets the limits: a 6 V battery reads against 6.2 and 6.0 V.
	await page.goto(`${v}/tyres`);
	await battery.getByRole('link', { name: /Made-up 12 Ah/ }).click();
	await page.waitForLoadState('networkidle');
	await expect(page.getByLabel('Type')).toHaveValue('lead-12');
	await page.getByLabel('Type').selectOption({ label: '6 V lead-acid' });
	await expect(page.getByText('Low below 6.2 V resting, flat below 6.0 V.')).toBeVisible();
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(/\/tyres$/);
	await expect(battery.getByText('6 V lead-acid')).toBeVisible();
	await battery.getByLabel('Voltage', { exact: true }).fill('6.3');
	await battery.getByRole('button', { name: '+ Add a reading' }).click();
	await expect(battery.getByText('6.30 V', { exact: true })).toBeVisible();
	await expect(battery.getByRole('note')).toHaveCount(0);
	await battery.getByLabel('Voltage', { exact: true }).fill('6.1');
	await battery.getByRole('button', { name: '+ Add a reading' }).click();
	await expect(battery.getByText('Below 6.2 V resting: give it a charge.')).toBeVisible();

	// A new battery starts as the same type as the one it replaces.
	await page.getByRole('link', { name: '+ Fit a battery' }).click();
	await expect(page.getByLabel('Type')).toHaveValue('lead-6');
});

test('a car: four wheels and a spare, and fitting a set', async ({ page }, info) => {
	await page.goto('/garage/new');
	await page.getByRole('radio', { name: 'Car' }).check();
	await page.getByLabel('Name').fill(`Car tyres ${info.project.name} ${Date.now().toString(36)}`);
	await page.getByLabel('Odometer now').fill('60000');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;

	// One tyre on its own: the car's places are offered.
	await page.goto(`${v}/tyres/new`);
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('radio', { name: 'Front left' })).toBeChecked();
	await page.getByRole('radio', { name: 'Spare' }).check();
	await page.getByLabel('Brand (optional)').fill('Spareco');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(/\/tyres$/);

	// A set on the four wheels, the spare left alone.
	await page.getByRole('link', { name: 'Fit a set' }).click();
	await page.waitForLoadState('networkidle');
	await expect(page.getByRole('checkbox', { name: /Front left/ })).toBeChecked();
	await expect(page.getByRole('checkbox', { name: /Spare/ })).not.toBeChecked();
	await page.getByLabel('Size').first().fill('205/55 R16');
	await page.getByLabel('DOT date').nth(1).fill('99');
	await page.getByLabel('Brand (optional)').fill('Acme');
	await page.getByLabel('Model (optional)').fill('Road 4');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('Use the four digits after DOT')).toBeVisible();
	await page.getByLabel('DOT date').nth(1).fill('0126');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page).toHaveURL(/\/tyres$/);

	const tyres = page.getByRole('region', { name: 'Tyres' });
	await expect(tyres.getByText('Acme Road 4')).toHaveCount(4);
	await expect(tyres.getByText('Acme Road 4 · 205/55 R16')).toHaveCount(1);
	await expect(tyres.locator('.position')).toHaveText([
		'Front left',
		'Front right',
		'Rear left',
		'Rear right',
		'Spare'
	]);

	// Sizes carry over to the next set.
	await page.getByRole('link', { name: 'Fit a set' }).click();
	await expect(page.getByLabel('Size').first()).toHaveValue('205/55 R16');
});
