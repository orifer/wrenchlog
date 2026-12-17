<script lang="ts">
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
		errors = {}
	}: {
		mode: 'new' | 'edit';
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
			unit="km"
			hint="Leave empty if you don't know it yet"
			value={values.km ?? ''}
			error={errors.km}
		/>
		<TextField
			label="Roughly how far per year"
			name="expectedKmPerYear"
			inputmode="numeric"
			unit="km"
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
			unit="km"
			hint="Used for dates until there are enough odometer readings"
			value={values.expectedKmPerYear ?? ''}
			error={errors.expectedKmPerYear}
		/>
		<TextField
			label="Range on a full tank"
			name="rangeKm"
			inputmode="numeric"
			unit="km"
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
