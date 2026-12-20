<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import {
		AppFooter,
		Button,
		ChoiceField,
		FormMessage,
		PageHeader,
		PushSettings,
		SectionLabel,
		SelectField,
		TextField
	} from '#lib';
	import { field } from '#lib/forms.js';
	import { DATE_STYLES, formatDate, formatDateAs } from '#lib/format.js';
	import type { Theme } from '#lib/theme.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const themes: { value: Theme; label: string; hint: string }[] = [
		{ value: 'light', label: 'Light', hint: 'Paper' },
		{ value: 'dark', label: 'Dark', hint: 'Workshop' },
		{ value: 'auto', label: 'Auto', hint: 'Follow this device' }
	];

	const lastSeen = (iso: string) => formatDate(iso.slice(0, 10));

	const message = (section: string) =>
		form && 'section' in form && form.section === section ? form : null;
</script>

<svelte:head>
	<title>Settings · Wrenchlog</title>
</svelte:head>

<PageHeader title="Settings" back={resolve('/garage')} backLabel="Back to garage" />

<main class="page">
	<section aria-labelledby="appearance">
		<SectionLabel><span id="appearance">Appearance</span></SectionLabel>
		<form
			method="POST"
			action="?/theme"
			class="themes"
			use:enhance={({ formData }) => {
				document.documentElement.dataset.theme = field(formData, 'theme');
				return async ({ update }) => update({ reset: false });
			}}
		>
			{#each themes as t (t.value)}
				<button
					type="submit"
					name="theme"
					value={t.value}
					class="theme"
					aria-pressed={data.theme === t.value}
				>
					<span class="theme-label">{t.label}</span>
					<span class="muted theme-hint">{t.hint}</span>
				</button>
			{/each}
		</form>
		<p class="muted note">Saved for this device only.</p>
	</section>

	<section aria-labelledby="schedule">
		<SectionLabel><span id="schedule">Due soon</span></SectionLabel>
		<form
			method="POST"
			action="?/schedule"
			class="stack"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: false })}
		>
			<p class="muted note">
				A task is due soon in the last part of its interval, but never earlier than the limits
				below.
			</p>
			<div class="grid">
				<TextField
					label="Last part of the interval"
					name="sharePercent"
					type="number"
					inputmode="numeric"
					min={0}
					max={50}
					unit="%"
					value={Math.round(data.schedule.dueSoon.share * 100)}
				/>
				<TextField
					label="At most"
					name="capKm"
					type="number"
					inputmode="numeric"
					min={0}
					unit={data.units.distance}
					value={data.capDistance}
				/>
				<TextField
					label="Or at most"
					name="capDays"
					type="number"
					inputmode="numeric"
					min={0}
					unit="days"
					value={data.schedule.dueSoon.capDays}
				/>
				<TextField
					label="Average distance over the last"
					name="kmPerDayWindowDays"
					type="number"
					inputmode="numeric"
					min={30}
					unit="days"
					value={data.schedule.kmPerDayWindowDays}
				/>
			</div>
			<FormMessage error={message('schedule')?.error} success={message('schedule')?.success} />
			<Button type="submit" variant="primary" block>Save</Button>
		</form>
	</section>

	<section aria-labelledby="units">
		<SectionLabel><span id="units">Units</span></SectionLabel>
		<form
			method="POST"
			action="?/units"
			class="stack"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: false })}
		>
			<ChoiceField
				label="Distance"
				name="distance"
				value={data.units.distance}
				options={[
					{ value: 'km', label: 'km' },
					{ value: 'mi', label: 'miles' }
				]}
			/>
			<ChoiceField
				label="Pressure"
				name="pressure"
				value={data.units.pressure}
				options={[
					{ value: 'bar', label: 'bar' },
					{ value: 'psi', label: 'psi' }
				]}
			/>
			<ChoiceField
				label="Torque"
				name="torque"
				value={data.units.torque}
				options={[
					{ value: 'Nm', label: 'Nm' },
					{ value: 'lb-ft', label: 'lb-ft' }
				]}
			/>
			<div class="grid">
				<TextField
					label="Currency"
					name="currency"
					maxlength={3}
					autocapitalize="characters"
					hint="Three-letter code, e.g. EUR, USD, GBP"
					value={data.currency}
				/>
			</div>
			<p class="muted note">
				Everything is kept in km, bar and Nm and shown in your units. Notebook values in the other
				unit show both, e.g. 110 Nm ≈ 81 lb-ft.
			</p>
			<FormMessage error={message('units')?.error} success={message('units')?.success} />
			<Button type="submit" variant="primary" block>Save</Button>
		</form>
	</section>

	<section aria-labelledby="format">
		<SectionLabel><span id="format">Numbers and dates</span></SectionLabel>
		<!-- No enhance: the whole page loads again, written the new way. -->
		<form method="POST" action="?/format" class="stack">
			<div class="grid">
				<SelectField
					label="Numbers"
					name="numbers"
					value={data.format.numbers}
					options={[
						{ value: 'comma-dot', label: '41,250.50' },
						{ value: 'dot-comma', label: '41.250,50' },
						{ value: 'space-comma', label: '41 250,50' }
					]}
				/>
				<SelectField
					label="Dates"
					name="dates"
					value={data.format.dates}
					options={DATE_STYLES.map((style) => ({
						value: style,
						label: formatDateAs(data.today, style)
					}))}
				/>
			</div>
			<p class="muted note">
				Numbers can be typed either way in any field. The words stay English.
			</p>
			<FormMessage error={message('format')?.error} success={message('format')?.success} />
			<Button type="submit" variant="primary" block>Save</Button>
		</form>
	</section>

	<section aria-labelledby="push">
		<SectionLabel><span id="push">Notifications</span></SectionLabel>
		<p class="muted note">
			Once a day from 9:00, one message per vehicle when a task becomes due soon and again when it
			becomes overdue, and ahead of a cost you asked to be reminded of. Each phone or computer is
			turned on separately.
		</p>
		<PushSettings />
		{#if data.pushDevices.length}
			<ul class="list">
				{#each data.pushDevices as d (d.id)}
					<li>
						<span>{d.device}</span>
						<form method="POST" action="?/pushRemove" use:enhance>
							<input type="hidden" name="id" value={d.id} />
							<Button type="submit" variant="quiet">Remove</Button>
						</form>
					</li>
				{/each}
			</ul>
		{/if}
		<FormMessage error={message('push')?.error} success={message('push')?.success} />
		<form method="POST" action="?/pushTest" use:enhance>
			<Button type="submit">Send a test</Button>
		</form>
	</section>

	<section aria-labelledby="data">
		<SectionLabel><span id="data">Your data</span></SectionLabel>
		<p class="muted note">
			One zip with a Wrenchlog file for every vehicle, archived ones too, with their pictures,
			manuals and receipts, and these settings without the password. Keep it somewhere safe, or
			import its vehicles in another Wrenchlog: its README says how.
		</p>
		<div>
			<Button href="/settings/everything" download data-sveltekit-reload>
				Download everything
			</Button>
		</div>
	</section>

	<section aria-labelledby="devices">
		<SectionLabel><span id="devices">Logged-in devices</span></SectionLabel>
		<ul class="list">
			{#each data.devices as d (d.id)}
				<li>
					<span>
						{d.device}{#if d.current}&nbsp;<span class="muted">· this device</span>{/if}
					</span>
					<span class="muted small">Last used {lastSeen(d.lastSeenAt)}</span>
				</li>
			{/each}
		</ul>
		<FormMessage success={message('devices')?.success} />
		<div class="row">
			<form method="POST" action="?/logoutOthers" use:enhance>
				<Button type="submit" variant="quiet">Log out other devices</Button>
			</form>
			<form method="POST" action="?/logoutAll">
				<Button type="submit" variant="quiet">Log out all devices</Button>
			</form>
			<form method="POST" action="/logout">
				<Button type="submit" variant="quiet">Log out</Button>
			</form>
		</div>
	</section>

	<section aria-labelledby="password">
		<SectionLabel><span id="password">Password</span></SectionLabel>
		<form method="POST" action="?/password" class="stack" use:enhance>
			<TextField
				label="Current password"
				name="current"
				type="password"
				autocomplete="current-password"
				required
			/>
			<TextField
				label="New password"
				name="password"
				type="password"
				autocomplete="new-password"
				minlength={10}
				required
				hint="At least 10 characters."
			/>
			<TextField
				label="Repeat new password"
				name="confirm"
				type="password"
				autocomplete="new-password"
				required
			/>
			<FormMessage error={message('password')?.error} success={message('password')?.success} />
			<Button type="submit" variant="primary" block>Change password</Button>
		</form>
	</section>

	<section aria-labelledby="clock">
		<SectionLabel><span id="clock">Date and time</span></SectionLabel>
		<p class="muted note">
			The app works out “today” in the time zone <strong>{data.timeZone}</strong>, where it’s
			{formatDate(data.today)}. Change it with the container’s <code>TZ</code> setting, e.g.
			<code>Europe/Madrid</code>.
		</p>
	</section>
</main>

<AppFooter />

<style>
	.page {
		display: flex;
		flex-direction: column;
		gap: var(--space-8);
		max-width: var(--content-max);
		margin: 0 auto;
		padding: var(--space-2) var(--space-4) var(--space-4);
	}

	section {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.stack {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		gap: var(--space-4);
	}

	.themes {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: var(--space-2);
	}

	.theme {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
		min-height: 64px;
		padding: var(--space-3);
		border-radius: var(--radius-md);
		border: 1.5px solid var(--line);
		background: var(--surface);
		cursor: pointer;
		text-align: left;
	}

	.theme[aria-pressed='true'] {
		border-color: var(--accent);
	}

	.theme-label {
		font-weight: 600;
	}

	.theme-hint,
	.note,
	.small {
		font-size: var(--text-sm);
	}

	.list {
		margin: 0;
		padding: 0;
		list-style: none;
		border: 1px solid var(--line);
		border-radius: var(--radius-md);
		background: var(--surface);
	}

	.list li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
	}

	.list li + li {
		border-top: 1px solid var(--line);
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
</style>
