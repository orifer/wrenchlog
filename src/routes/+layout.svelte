<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import '#lib/styles/base.css';
	import { clearSending, guardSubmit } from '#lib/enhance.js';
	import { setFormat } from '#lib/format.js';
	import Toast from '#lib/components/Toast.svelte';
	import { showToast } from '#lib/toast.svelte.js';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();

	// Before any page renders, here and in the browser. Saving the setting
	// reloads the page, so this needn't follow later changes.
	// svelte-ignore state_referenced_locally
	setFormat(data.format);

	// Coming back to the app after a while (another device may have changed
	// something, or the day may have changed): load the data again.
	// Only screens without a form, so nothing being typed is replaced.
	const STALE_AFTER_MS = 60_000;
	const REFRESHABLE = new Set([
		'/garage',
		'/v/[slug]/(tabs)',
		'/v/[slug]/(tabs)/history',
		'/v/[slug]/(tabs)/more',
		'/v/[slug]/tasks',
		'/v/[slug]/tasks/[id]'
	]);
	let hiddenAt = 0;

	// A form sent without the app's script (one that reloads the page, such as
	// Numbers and dates) arrives here with its answer: confirm it the same way.
	onMount(() => {
		const success = (page.form as { success?: unknown } | null)?.success;
		if (typeof success === 'string') showToast(success);
	});

	function onVisibilityChange() {
		if (document.visibilityState === 'hidden') {
			hiddenAt = Date.now();
		} else if (
			hiddenAt &&
			Date.now() - hiddenAt > STALE_AFTER_MS &&
			REFRESHABLE.has(page.route.id ?? '')
		) {
			void invalidateAll();
		}
	}
</script>

<svelte:document onvisibilitychange={onVisibilityChange} onsubmitcapture={guardSubmit} />
<svelte:window onpageshow={clearSending} />

{@render children()}

<Toast />
