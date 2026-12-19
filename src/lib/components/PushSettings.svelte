<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Button from './Button.svelte';

	/**
	 * Turns push notifications on or off for the device in hand. The browser
	 * asks for permission only after a tap (required on iPhone).
	 */
	let status = $state<'checking' | 'unavailable' | 'off' | 'on' | 'busy'>('checking');
	let reason = $state('');
	let problem = $state('');

	function unavailableReason(): string {
		if (!window.isSecureContext)
			return "Notifications need the app's https address (the one through the tunnel). Open Wrenchlog there to turn them on.";
		const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
		const standalone =
			window.matchMedia('(display-mode: standalone)').matches ||
			(navigator as unknown as { standalone?: boolean }).standalone === true;
		if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
			return ios && !standalone
				? 'On iPhone and iPad, add Wrenchlog to the home screen (Share → Add to Home Screen) and open it from there.'
				: "This browser can't show notifications.";
		}
		if (Notification.permission === 'denied')
			return "Notifications are blocked for this site. Allow them in the browser's site settings, then come back.";
		return '';
	}

	/** The app registers its service worker on load; this waits for it. */
	async function registration(): Promise<ServiceWorkerRegistration> {
		return Promise.race([
			navigator.serviceWorker.ready,
			new Promise<never>((_, reject) =>
				setTimeout(
					() => reject(new Error('the notification helper didn’t start; reload the page')),
					10_000
				)
			)
		]);
	}

	async function refresh() {
		reason = unavailableReason();
		if (reason) {
			status = 'unavailable';
			return;
		}
		const sub = await (await registration()).pushManager.getSubscription();
		status = sub ? 'on' : 'off';
	}

	onMount(() => {
		refresh().catch((e) => {
			status = 'unavailable';
			reason = `Notifications can’t be used here: ${e instanceof Error ? e.message : String(e)}.`;
		});
	});

	function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
		const b64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
		const raw = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
		const bytes = new Uint8Array(new ArrayBuffer(raw.length));
		for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
		return bytes;
	}

	async function turnOn() {
		problem = '';
		status = 'busy';
		try {
			if ((await Notification.requestPermission()) !== 'granted') {
				await refresh();
				if (!reason) problem = 'Notifications weren’t allowed.';
				return;
			}
			const { publicKey } = (await (await fetch('/settings/push')).json()) as { publicKey: string };
			const reg = await registration();
			const sub = await reg.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: keyBytes(publicKey)
			});
			const res = await fetch('/settings/push', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(sub.toJSON())
			});
			if (!res.ok) throw new Error(`The server answered ${res.status}`);
			status = 'on';
			await invalidateAll();
		} catch (e) {
			problem = `Couldn’t turn them on: ${e instanceof Error ? e.message : String(e)}`;
			await refresh().catch(() => undefined);
		}
	}

	async function turnOff() {
		problem = '';
		status = 'busy';
		try {
			const sub = await (await registration()).pushManager.getSubscription();
			if (sub) {
				await fetch('/settings/push', {
					method: 'DELETE',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ endpoint: sub.endpoint })
				});
				await sub.unsubscribe();
			}
			status = 'off';
			await invalidateAll();
		} catch (e) {
			problem = `Couldn’t turn them off: ${e instanceof Error ? e.message : String(e)}`;
			await refresh().catch(() => undefined);
		}
	}
</script>

<div class="stack this-device" aria-live="polite">
	{#if status === 'checking'}
		<p class="muted small">Checking this device…</p>
	{:else if status === 'unavailable'}
		<p class="muted small">{reason}</p>
	{:else if status === 'on'}
		<p class="small">On for this device.</p>
		<div><Button variant="quiet" onclick={turnOff}>Turn off on this device</Button></div>
	{:else}
		<div>
			<Button variant="primary" disabled={status === 'busy'} onclick={turnOn}>
				Turn on for this device
			</Button>
		</div>
	{/if}
	{#if problem}<p class="error small" role="alert">{problem}</p>{/if}
</div>
