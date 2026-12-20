<script lang="ts" module>
	/** The app's line icons: 24 px grid, 2 px round strokes, drawn in the text colour. */
	export type IconName =
		| 'value'
		| 'table'
		| 'steps'
		| 'note'
		| 'checklist'
		| 'link'
		| 'manual'
		| 'image'
		| 'wrench'
		| 'pin'
		| 'more'
		| 'bookmark-plus'
		| 'sliders'
		| 'check'
		| 'chevron';
</script>

<script lang="ts">
	let {
		name,
		size = 20,
		filled = false
	}: {
		name: IconName;
		size?: number;
		/** Fill the shape too, as a pinned pin does. */
		filled?: boolean;
	} = $props();
</script>

<svg
	class="icon"
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if name === 'value'}
		<path d="M4 16a8 8 0 0 1 16 0" /><path d="M12 16l4-5" /><path d="M4 20h16" />
	{:else if name === 'table'}
		<rect x="4" y="5" width="16" height="14" rx="2" /><path d="M4 10h16M10 10v9" />
	{:else if name === 'steps'}
		<path d="M4 19h5v-5h5V9h6" /><path d="M20 5v4" />
	{:else if name === 'note'}
		<path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4" /><path d="M9 12h7M9 16h5" />
	{:else if name === 'checklist'}
		<rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 12l3 3 5-6" />
	{:else if name === 'link'}
		<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
		<path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
	{:else if name === 'manual'}
		<path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5c-3-.5-6 0-8 1.5z" /><path
			d="M12 6v14.5"
		/>
	{:else if name === 'image'}
		<rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="1.6" /><path
			d="M21 16l-5-5-8 8"
		/>
	{:else if name === 'wrench'}
		<path
			d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"
		/>
	{:else if name === 'pin'}
		<path d="M9 3h6l-1 7 3 3H7l3-3z" fill={filled ? 'currentColor' : 'none'} /><path d="M12 13v8" />
	{:else if name === 'more'}
		<circle cx="5" cy="12" r="1.2" fill="currentColor" /><circle
			cx="12"
			cy="12"
			r="1.2"
			fill="currentColor"
		/><circle cx="19" cy="12" r="1.2" fill="currentColor" />
	{:else if name === 'bookmark-plus'}
		<path d="M6 3h12v18l-6-4-6 4z" /><path d="M12 7v6M9 10h6" />
	{:else if name === 'sliders'}
		<path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle
			cx="10"
			cy="17"
			r="2"
		/>
	{:else if name === 'check'}
		<path d="M5 12.5l4.5 4.5L19 7.5" />
	{:else if name === 'chevron'}
		<path d="M9 6l6 6-6 6" />
	{/if}
</svg>

<style>
	.icon {
		flex: none;
		display: block;
	}
</style>
