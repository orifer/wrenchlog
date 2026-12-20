<script lang="ts">
	import { enhance } from '#lib/enhance.js';
	import { resolve } from '$app/paths';
	import {
		AppFooter,
		Button,
		ChoiceField,
		FormMessage,
		Icon,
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

	/**
	 * Units, currency and formats save as soon as one is picked (U14). A change
	 * made while the last one is still being saved is sent once that one is done,
	 * rather than refused by the one-save-at-a-time guard.
	 */
	async function saveOnChange(event: Event) {
		const form = event.currentTarget as HTMLFormElement;
		while (form.dataset.sending) await new Promise((done) => setTimeout(done, 50));
		form.requestSubmit();
	}
</script>

<svelte:head>
	<title>Settings · Wrenchlog</title>
</svelte:head>

<PageHeader title="Settings" back={resolve('/garage')} backLabel="Back to garage" />

<main class="page">
	<section class="card" aria-labelledby="appearance">
		<SectionLabel><span id="appearance">Appearance</span></SectionLabel>
		<form
			method="POST"
			action="?/theme"
			class="themes"
			data-saved="Saved"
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
					<span class="theme-top">
						<span class="theme-label">{t.label}</span>
						{#if data.theme === t.value}<Icon name="check" size={18} />{/if}
					</span>
					<span class="muted theme-hint">{t.hint}</span>
				</button>
			{/each}
		</form>
		<p class="muted note">Saved when you tap it, for this device only.</p>
	</section>

	<section class="card" aria-labelledby="units">
		<SectionLabel><span id="units">Units</span></SectionLabel>
		<form
			method="POST"
			action="?/units"
			class="stack"
			onchange={saveOnChange}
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
			<SelectField
				label="Currency"
				name="currency"
				value={data.currency}
				options={data.currencies}
			/>
			<p class="muted note">
				Saved when you tap it. Everything is kept in km, bar and Nm and shown in your units.
				Notebook values in the other unit show both, e.g. 110 Nm ≈ 81 lb-ft.
			</p>
			<FormMessage error={message('units')?.error} />
			<noscript><Button type="submit" block>Save</Button></noscript>
		</form>
	</section>

	<section class="card" aria-labelledby="format">
		<SectionLabel><span id="format">Numbers and dates</span></SectionLabel>
		<!-- No enhance: the whole page loads again, written the new way. -->
		<form method="POST" action="?/format" class="stack" onchange={saveOnChange}>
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
				Saved when you pick one. Numbers can be typed either way in any field. The words stay
				English.
			</p>
			<FormMessage error={message('format')?.error} />
			<noscript><Button type="submit" block>Save</Button></noscript>
		</form>
	</section>

	<section class="card" aria-labelledby="schedule">
		<SectionLabel><span id="schedule">Due soon</span></SectionLabel>
		<form
			method="POST"
			action="?/schedule"
			class="stack"
			data-saved="Saved"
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
			<FormMessage error={message('schedule')?.error} />
			<Button type="submit" variant="primary" block>Save</Button>
		</form>
	</section>

	<section class="card" aria-labelledby="push">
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
		<FormMessage error={message('push')?.error} />
		<form method="POST" action="?/pushTest" use:enhance>
			<Button type="submit">Send a test</Button>
		</form>
	</section>

	<section class="card" aria-labelledby="devices">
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

	<section class="card" aria-labelledby="data">
		<SectionLabel><span id="data">Password and data</span></SectionLabel>
		<ul class="list links">
			<li>
				<a href={resolve('/settings/password')}>
					<span>Change password</span>
					<Icon name="chevron" size={16} />
				</a>
			</li>
			<li>
				<a href={resolve('/settings/everything')} download data-sveltekit-reload>
					<span class="what">
						<span>Download everything</span>
						<span class="muted small">
							One zip: every vehicle, archived ones too, with pictures, manuals and receipts, and
							these settings without the password. Its README says how to import it.
						</span>
					</span>
					<Icon name="chevron" size={16} />
				</a>
			</li>
		</ul>
	</section>

	<section class="card" aria-labelledby="clock">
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
		gap: var(--space-4);
		max-width: var(--content-max);
		margin: 0 auto;
		padding: var(--space-2) var(--space-4) var(--space-4);
	}

	/* Each section is one card with its label inside (U14). */
	section {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
		padding: var(--space-4);
		border-radius: var(--radius-md);
		border: 1px solid var(--line);
		background: var(--surface);
	}

	section > :global(*) {
		margin: 0;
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
		border: 1.5px solid var(--field-line);
		background: var(--bg);
		color: var(--text);
		cursor: pointer;
		text-align: left;
	}

	/* Chosen: the neutral selected look, with a tick. */
	.theme[aria-pressed='true'] {
		background: var(--line);
		border-color: var(--muted);
	}

	.theme-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		align-self: stretch;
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
		background: var(--bg);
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

	.links li {
		padding: 0;
	}

	.links a {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		width: 100%;
		min-height: 48px;
		padding: var(--space-3) var(--space-4);
		color: var(--text);
		text-decoration: none;
	}

	.links :global(svg) {
		color: var(--muted);
	}

	.what {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
</style>
