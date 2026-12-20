<script lang="ts" generics="T extends string">
	type Option = { value: T; label: string };

	let {
		options,
		value = $bindable(),
		label
	}: { options: Option[]; value: T; label: string } = $props();
</script>

<div class="segmented" role="radiogroup" aria-label={label}>
	{#each options as option (option.value)}
		<button
			type="button"
			role="radio"
			aria-checked={value === option.value}
			class:selected={value === option.value}
			onclick={() => (value = option.value)}
		>
			{option.label}
		</button>
	{/each}
</div>

<style>
	.segmented {
		display: flex;
		gap: var(--space-1);
		padding: var(--space-1);
		border-radius: var(--radius-sm);
		background: var(--surface);
		border: 1px solid var(--field-line);
	}

	button {
		flex: 1;
		min-height: 36px;
		padding: 0 var(--space-3);
		border: 0;
		border-radius: var(--radius-xs);
		background: transparent;
		color: var(--muted);
		font-size: var(--text-sm);
		font-weight: 600;
		cursor: pointer;
	}

	.selected {
		background: var(--line);
		color: var(--text);
	}
</style>
