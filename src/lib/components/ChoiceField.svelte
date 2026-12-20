<script lang="ts">
	/** A small set of choices shown side by side. Real radio buttons, so it works without scripts. */
	type Option = { value: string; label: string };

	let {
		label,
		name,
		options,
		columns,
		value = $bindable()
	}: {
		label: string;
		name: string;
		options: Option[];
		/** Lay the options out in this many columns instead of one row. */
		columns?: number;
		value?: string;
	} = $props();
</script>

<fieldset class="choice">
	<legend>{label}</legend>
	<div class="options" class:grid={columns} style:--columns={columns}>
		{#each options as option (option.value)}
			<label class="option">
				<input type="radio" {name} value={option.value} bind:group={value} />
				<span>{option.label}</span>
			</label>
		{/each}
	</div>
</fieldset>

<style>
	.choice {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	legend {
		padding: 0;
		margin-bottom: var(--space-1);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.options {
		display: flex;
		gap: var(--space-1);
		padding: var(--space-1);
		border-radius: var(--radius-sm);
		background: var(--surface);
		border: 1px solid var(--field-line);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
	}

	.option {
		flex: 1;
		position: relative;
	}

	input {
		position: absolute;
		opacity: 0;
		inset: 0;
		margin: 0;
		cursor: pointer;
	}

	span {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 36px;
		padding: 0 var(--space-3);
		border-radius: var(--radius-xs);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--muted);
		text-align: center;
	}

	input:checked + span {
		background: var(--line);
		color: var(--text);
	}

	input:focus-visible + span {
		outline: 2px solid var(--focus);
		outline-offset: 1px;
	}
</style>
