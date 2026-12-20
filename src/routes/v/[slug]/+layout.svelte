<script lang="ts">
	import { rememberShown } from '#lib/last-vehicle.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// The home-screen shortcuts open the vehicle shown last. Remembered here, as the page
	// is shown, and not when its data loads: hovering a link in the garage preloads it.
	$effect(() => {
		if (data.file.vehicle.status !== 'archived') rememberShown(data.slug);
	});
</script>

{@render children()}
