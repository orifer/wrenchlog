import { expect, test } from '@playwright/test';

// Made-up example data only.
test('tyres and battery: fit, age warning, replace, readings', async ({ page }, info) => {
	await page.goto('/garage/new');
	await page.getByLabel('Name').fill(`Tyres ${info.project.name} ${Date.now().toString(36)}`);
	await page.getByLabel('Odometer now').fill('20000');
	await page.getByRole('button', { name: 'Add vehicle' }).click();
	await expect(page).toHaveURL(/\/v\/[a-z0-9-]+$/);
	const v = new URL(page.url()).pathname;

	await page.goto(`${v}/more`);
	await page.getByRole('link', { name: /Tyres & battery/ }).click();
	await expect(page.getByText('No tyres yet.')).toBeVisible();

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

	// A battery with two readings, the last one low.
	await page.getByRole('link', { name: '+ Fit a battery' }).click();
	await page.getByLabel('Model (optional)').fill('Made-up 12 Ah');
	await page.getByRole('button', { name: 'Save' }).click();
	const battery = page.getByRole('region', { name: 'Battery' });
	await battery.getByLabel('Voltage').fill('12,7');
	await battery.getByLabel('Date').fill('2026-11-01');
	await battery.getByRole('button', { name: '+ Add a reading' }).click();
	await expect(battery.getByText('12.70 V')).toBeVisible();
	await expect(battery.getByLabel('Voltage')).toHaveValue('');
	await battery.getByLabel('Voltage').fill('12.2');
	await battery.getByRole('button', { name: '+ Add a reading' }).click();
	await expect(battery.getByText('12.20 V')).toBeVisible();
	await expect(battery.getByText(/give it a charge/)).toBeVisible();

	await page.goto(`${v}/more`);
	await expect(page.getByRole('link', { name: /Tyres & battery/ })).toContainText('1 to check');
});
