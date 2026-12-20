<script lang="ts">
	import { APP_VERSION, RELEASE_NOTES_URL, versionMonth } from '#lib/version.js';

	const month = versionMonth(APP_VERSION);
</script>

<footer class="footer">
	<span>
		Wrenchlog <span class="num">{APP_VERSION}</span>{#if month}&nbsp;· {month}{/if}
	</span>
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- external link -->
	<a href={RELEASE_NOTES_URL} rel="noopener noreferrer" target="_blank">Release notes on GitHub</a>
</footer>

<style>
	.footer {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0;
		padding: var(--space-6) var(--space-4) var(--space-5);
		color: var(--muted);
		font-size: var(--text-xs);
	}

	a {
		display: inline-flex;
		align-items: center;
		min-height: var(--touch);
		color: var(--muted);
	}
</style>
