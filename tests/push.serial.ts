import { expect, test } from '@playwright/test';

// Made-up example data only. Changes app-wide state: runs after the other tests.
test('notifications: settings, test message and removing a device', async ({ page }) => {
	await page.goto('/settings');
	const push = page.getByRole('region', { name: 'Notifications' });
	// Headless Chromium reports notifications as blocked; a real browser offers the button.
	await expect(
		push
			.getByRole('button', { name: 'Turn on for this device' })
			.or(push.getByText('Notifications are blocked for this site.', { exact: false }))
	).toBeVisible();

	await push.getByRole('button', { name: 'Send a test' }).click();
	await expect(push.getByText('No device has notifications on yet.')).toBeVisible();

	// The app registers its service worker, which the device toggle waits for.
	const script = await page.evaluate(async () => {
		const reg = await navigator.serviceWorker.ready;
		return reg.active?.scriptURL ?? '';
	});
	expect(script).toMatch(/\/service-worker\.js$/);

	// The service worker is served without a login, for the browser to register.
	const sw = await page.request.get('/service-worker.js', { maxRedirects: 0 });
	expect(sw.status()).toBe(200);
	expect(await sw.text()).toContain('showNotification');

	// A made-up device whose push service can't be reached.
	const key = (await (await page.request.get('/settings/push')).json()) as { publicKey: string };
	expect(key.publicKey).toMatch(/^[A-Za-z0-9_-]{87}$/);
	const bad = await page.request.post('/settings/push', {
		data: { endpoint: 'http://192.168.1.2/x', keys: { p256dh: 'a', auth: 'b' } }
	});
	expect(bad.status()).toBe(400);
	const ok = await page.request.post('/settings/push', {
		data: {
			endpoint: 'https://push.invalid/made-up',
			keys: {
				p256dh:
					'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
				auth: 'tBHItJI5svbpez7KI4CCXg'
			}
		}
	});
	expect(ok.ok()).toBe(true);

	await page.reload();
	await expect(push.getByRole('listitem')).toHaveCount(1);
	await push.getByRole('button', { name: 'Send a test' }).click();
	await expect(push.getByText(/push service didn’t take it/)).toBeVisible();

	await push.getByRole('button', { name: 'Remove' }).click();
	await expect(push.getByRole('listitem')).toHaveCount(0);
});
