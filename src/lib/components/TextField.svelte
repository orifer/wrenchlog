<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	type Props = {
		label: string;
		hint?: string;
		error?: string;
		/** Unit shown after the value, e.g. "km". */
		unit?: string;
		value?: string | number | null;
	} & Omit<HTMLInputAttributes, 'value'>;

	let { label, hint, error, unit, value = $bindable(), id, ...rest }: Props = $props();

	const uid = $props.id();
	const inputId = $derived(id ?? `field-${uid}`);
	const hintId = $derived(`${inputId}-hint`);
</script>

<div class="field" class:invalid={!!error}>
	<label for={inputId}>{label}</label>
	<div class="control">
		<input
			id={inputId}
			bind:value
			aria-invalid={error ? true : undefined}
			aria-describedby={hint || error ? hintId : undefined}
			{...rest}
		/>
		{#if unit}<span class="unit num">{unit}</span>{/if}
	</div>
	{#if error}
		<p id={hintId} class="message error">{error}</p>
	{:else if hint}
		<p id={hintId} class="message">{hint}</p>
	{/if}
</div>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	label {
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.control {
		display: flex;
		align-items: center;
		min-height: var(--touch);
		border-radius: var(--radius-sm);
		background: var(--surface);
		border: 1.5px solid var(--field-line);
	}

	.control:focus-within {
		border-color: var(--focus);
	}

	input {
		flex: 1;
		min-width: 0;
		min-height: var(--touch);
		padding: 0 var(--space-3);
		border: 0;
		background: transparent;
		font-size: var(--text-md);
	}

	input:focus-visible {
		outline: none;
	}

	.unit {
		padding-right: var(--space-3);
		color: var(--muted);
		font-size: var(--text-sm);
	}

	.message {
		font-size: var(--text-sm);
		color: var(--muted);
	}

	.invalid .control {
		border-color: var(--overdue-marker);
	}

	.error {
		color: var(--overdue-ink);
	}
</style>
