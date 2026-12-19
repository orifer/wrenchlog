/**
 * Only for push notifications: shows them and opens the app when one is
 * tapped. Pages and files are not cached (no offline mode, D14).
 */

const sw = self as unknown as ServiceWorkerGlobalScope;

interface Message {
	title?: string;
	body?: string;
	url?: string;
}

sw.addEventListener('install', () => void sw.skipWaiting());
sw.addEventListener('activate', (event) => event.waitUntil(sw.clients.claim()));

sw.addEventListener('push', (event) => {
	let message: Message;
	try {
		message = (event.data?.json() ?? {}) as Message;
	} catch {
		message = { body: event.data?.text() };
	}
	event.waitUntil(
		sw.registration.showNotification(message.title || 'Wrenchlog', {
			body: message.body ?? '',
			icon: '/icon-192.png',
			badge: '/icon-192.png',
			data: { url: message.url || '/' },
			tag: message.url || 'wrenchlog'
		})
	);
});

sw.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const path = (event.notification.data as { url?: string } | null)?.url ?? '/';
	// Only paths inside the app.
	const target = new URL(path.startsWith('/') ? path : '/', sw.location.origin).href;
	event.waitUntil(
		(async () => {
			const windows = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
			for (const client of windows) {
				if ('focus' in client) {
					await client.focus();
					await client.navigate(target).catch(() => undefined);
					return;
				}
			}
			await sw.clients.openWindow(target);
		})()
	);
});
