<script lang="ts">
	import type { DistanceUnit } from '../units';
	import { VEHICLE_COLOURS } from '../schemas/vehicle';
	import ChoiceField from './ChoiceField.svelte';
	import TextAreaField from './TextAreaField.svelte';
	import TextField from './TextField.svelte';

	/**
	 * Fields of the create and edit vehicle forms. "new" asks only what's needed
	 * to start, plus today's odometer; "edit" shows every detail.
	 */
	let {
		mode,
		values = {},
		errors = {},
		distance = 'km'
	}: {
		mode: 'new' | 'edit';
		distance?: DistanceUnit;
		values?: Record<string, string>;
		errors?: Record<string, string>;
	} = $props();

	const types = [
		{ value: 'motorcycle', label: 'Motorcycle' },
		{ value: 'car', label: 'Car' },
		{ value: 'other', label: 'Other' }
	];
</script>

<TextField
	label="Name"
	name="name"
	required
	maxlength={80}
	hint={mode === 'new' ? 'How you call it, e.g. "The red one"' : undefined}
	value={values.name ?? ''}
	error={errors.name}
/>
<ChoiceField label="Type" name="type" options={types} value={values.type ?? 'motorcycle'} />
<!-- A colour to tell it apart in the garage (U23): round swatches, real radio buttons. -->
<fieldset class="colours">
	<legend>Colour</legend>
	<div class="swatches">
		<label class="swatch none" title="No colour">
			<input type="radio" name="colour" value="" checked={!values.colour} />
			<span class="visually-hidden">No colour</span>
		</label>
		{#each VEHICLE_COLOURS as c (c)}
			<label
				class="swatch"
				title={c[0].toUpperCase() + c.slice(1)}
				style:--swatch="var(--vc-{c}-ink)"
			>
				<input type="radio" name="colour" value={c} checked={values.colour === c} />
				<span class="visually-hidden">{c[0].toUpperCase() + c.slice(1)}</span>
			</label>
		{/each}
	</div>
</fieldset>
<div class="fields">
	<TextField
		label="Make"
		name="make"
		maxlength={80}
		value={values.make ?? ''}
		error={errors.make}
	/>
	<TextField
		label="Model"
		name="model"
		maxlength={80}
		value={values.model ?? ''}
		error={errors.model}
	/>
	<TextField
		label="Year"
		name="year"
		inputmode="numeric"
		maxlength={4}
		value={values.year ?? ''}
		error={errors.year}
	/>
</div>

{#if mode === 'new'}
	<div class="fields">
		<TextField
			label="Odometer now"
			name="km"
			inputmode="numeric"
			unit={distance}
			hint="Leave empty if you don't know it yet"
			value={values.km ?? ''}
			error={errors.km}
		/>
		<TextField
			label="Roughly how far per year"
			name="expectedKmPerYear"
			inputmode="numeric"
			unit={distance}
			hint="A guess is fine. Used for dates until there are enough odometer readings"
			value={values.expectedKmPerYear ?? ''}
			error={errors.expectedKmPerYear}
		/>
	</div>
{:else}
	<div class="fields">
		<TextField
			label="Owned since"
			name="ownedSince"
			type="date"
			value={values.ownedSince ?? ''}
			error={errors.ownedSince}
		/>
		<TextField
			label="Manufactured"
			name="manufactureDate"
			type="date"
			value={values.manufactureDate ?? ''}
			error={errors.manufactureDate}
		/>
		<TextField
			label="Licence plate"
			name="licensePlate"
			maxlength={32}
			autocapitalize="characters"
			value={values.licensePlate ?? ''}
			error={errors.licensePlate}
		/>
		<TextField
			label="VIN"
			name="vin"
			maxlength={32}
			autocapitalize="characters"
			value={values.vin ?? ''}
			error={errors.vin}
		/>
		<TextField
			label="Roughly how far per year"
			name="expectedKmPerYear"
			inputmode="numeric"
			unit={distance}
			hint="Used for dates until there are enough odometer readings"
			value={values.expectedKmPerYear ?? ''}
			error={errors.expectedKmPerYear}
		/>
		<TextField
			label="Laid up until (optional)"
			name="laidUpUntil"
			type="date"
			hint="Off the road for a winter or a rebuild: dates by distance start from this day. Clear it when you ride again."
			value={values.laidUpUntil ?? ''}
			error={errors.laidUpUntil}
		/>
		<TextField
			label="Range on a full tank"
			name="rangeKm"
			inputmode="numeric"
			unit={distance}
			value={values.rangeKm ?? ''}
			error={errors.rangeKm}
		/>
		<TextField
			label="Yearly maintenance budget"
			name="maintenanceBudget"
			inputmode="decimal"
			value={values.maintenanceBudget ?? ''}
			error={errors.maintenanceBudget}
		/>
		<TextField
			label="Typical workshop price"
			name="workshopPrice"
			inputmode="decimal"
			value={values.workshopPrice ?? ''}
			error={errors.workshopPrice}
		/>
	</div>
	<TextAreaField
		label="Notes"
		name="notes"
		rows={4}
		value={values.notes ?? ''}
		error={errors.notes}
	/>
{/if}

<style>
	.colours {
		margin: 0;
		padding: 0;
		border: 0;
		min-width: 0;
	}

	.colours legend {
		padding: 0;
		margin-bottom: var(--space-2);
		font-size: var(--text-sm);
		font-weight: 600;
	}

	.swatches {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.swatch {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--touch);
		height: var(--touch);
		border-radius: 50%;
		cursor: pointer;
	}

	/* The colour itself, ringed when chosen. */
	.swatch::before {
		content: '';
		width: 30px;
		height: 30px;
		border-radius: 50%;
		background: var(--swatch);
	}

	.swatch.none::before {
		background: var(--nav);
		border: 1.5px dashed var(--field-line);
		box-sizing: border-box;
	}

	.swatch:has(input:checked)::before {
		box-shadow:
			0 0 0 2px var(--bg),
			0 0 0 4px var(--text);
	}

	.swatch:has(input:focus-visible)::before {
		outline: 3px solid var(--focus);
		outline-offset: 4px;
	}

	.swatch input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
</style>
