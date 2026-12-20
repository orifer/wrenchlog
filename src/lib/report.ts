/**
 * The service history report: one self-contained HTML page to hand to a buyer.
 * Inline styles, no scripts, fonts or images, so it opens anywhere and prints
 * to PDF from any browser. Everything the owner typed is escaped.
 */

import {
	batteryLists,
	sortedReadings,
	sortedTread,
	tyreAge,
	tyreLists
} from './domain/components.js';
import { serviceTitle, type Overview } from './domain/overview.js';
import { formatDate, formatDistance, formatMoney, formatMonths, formatNumber } from './format.js';
import { BATTERY_KIND_LABELS, type ServiceRecord, type VehicleFile } from './schemas/vehicle.js';
import { statusLine } from './status.js';
import type { Units } from './units.js';

export interface ReportOptions {
	costs: boolean;
	/** Notes on services, tyres and batteries. */
	notes: boolean;
	fullVin: boolean;
	/** The odometer readings, as a table. */
	odometer: boolean;
}

export interface ReportInput {
	file: VehicleFile;
	overview: Overview;
	today: string;
	units: Units;
	currency: string;
	options: ReportOptions;
}

/** Tasks shown under "Coming up", at most. */
const COMING_UP = 8;

export function escapeHtml(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

/** Every character but the last four becomes a dot: "•••••••••••••3456". */
export function maskVin(vin: string): string {
	return vin.length <= 4 ? vin : '•'.repeat(vin.length - 4) + vin.slice(-4);
}

/** Who did the work, as far as the record says. */
function doneBy(record: ServiceRecord): string {
	if (record.vendor) return record.vendor;
	if (record.diy === true) return 'Owner';
	if (record.diy === false) return 'Workshop';
	return '';
}

/** A file name for the report: "speed-triple-service-history-2027-03-14.html". */
export function reportFileName(slug: string, today: string): string {
	return `${slug}-service-history-${today}.html`;
}

export function buildReport({ file, overview, today, units, currency, options }: ReportInput) {
	const e = escapeHtml;
	const v = file.vehicle;
	const unit = units.distance;

	const details: [string, string][] = [];
	const makeModel = [v.make, v.model].filter(Boolean).join(' ');
	if (makeModel) details.push(['Make and model', makeModel]);
	if (v.year) details.push(['Year', String(v.year)]);
	if (v.vin) details.push(['VIN', options.fullVin ? v.vin : maskVin(v.vin)]);
	if (v.licensePlate) details.push(['Plate', v.licensePlate]);
	if (v.ownedSince) details.push(['Owned since', formatDate(v.ownedSince)]);
	if (overview.currentKm !== undefined)
		details.push(['Odometer', formatDistance(overview.currentKm, unit)]);

	const comingUp = overview.items
		.filter((i) => ['overdue', 'soon', 'ok'].includes(i.schedule.status))
		.slice(0, COMING_UP);

	const overdue = comingUp.filter((i) => i.schedule.status === 'overdue');
	const ahead = comingUp.filter((i) => i.schedule.status !== 'overdue');
	const taskList = (heading: string, items: typeof comingUp) =>
		items.length
			? `<h2>${heading}</h2>\n<ul>${items
					.map(
						(i) =>
							`<li${i.schedule.status === 'overdue' ? ' class="overdue"' : ''}>${e(i.task.name)} · ${e(statusLine(i.schedule, today, unit))}</li>`
					)
					.join('')}</ul>`
			: '';

	const tasksById = new Map(file.tasks.map((t) => [t.id, t]));

	// Every active task with its interval and when it was last done, from the
	// log or from what was entered before the log began.
	const scheduled = overview.items
		.filter((i) => i.task.active)
		.sort((a, b) => a.task.order - b.task.order);
	const every = (t: { intervalKm?: number; intervalMonths?: number }) =>
		[
			t.intervalKm && formatDistance(t.intervalKm, unit),
			t.intervalMonths && formatMonths(t.intervalMonths)
		]
			.filter(Boolean)
			.join(' or ') || '—';
	const lastDone = (d: { date?: string; km?: number }) =>
		[d.date && formatDate(d.date), d.km !== undefined && formatDistance(d.km, unit)]
			.filter(Boolean)
			.join(' · ') || 'Not recorded';
	const scheduleTable = scheduled.length
		? `<h2>Maintenance schedule</h2>
<table class="plain">
<thead><tr><th>Task</th><th>Every</th><th>Last done</th></tr></thead>
<tbody>
${scheduled.map((i) => `<tr><td>${e(i.task.name)}</td><td class="nowrap">${e(every(i.task))}</td><td class="nowrap">${e(lastDone(i.schedule.lastDone))}</td></tr>`).join('\n')}
</tbody>
</table>`
		: '';

	const { fitted: tyres } = tyreLists(file);
	const tyreTable = tyres.length
		? `<h2>Tyres</h2>
<table class="plain">
<thead><tr><th>Position</th><th>Tyre</th><th>Made</th><th>Fitted</th></tr></thead>
<tbody>
${tyres
	.map((t) => {
		const age = tyreAge(t, today);
		const tread = sortedTread(t).at(-1);
		const name = [
			[t.brand, t.model].filter(Boolean).join(' '),
			t.size,
			tread && `tread ${formatNumber(tread.mm, 1)} mm on ${formatDate(tread.date)}`
		]
			.filter(Boolean)
			.join(' · ');
		const made = t.dot
			? `DOT ${t.dot}${age ? ` · ${age.years} ${age.years === 1 ? 'year' : 'years'} old` : ''}`
			: '';
		const notes = options.notes && t.notes ? `<div class="notes">${e(t.notes)}</div>` : '';
		return `<tr><td>${e(t.position)}</td><td>${e(name)}${notes}</td><td class="nowrap">${e(made)}</td><td class="nowrap">${e(lastDone({ date: t.fittedDate, km: t.fittedKm }))}</td></tr>`;
	})
	.join('\n')}
</tbody>
</table>`
		: '';

	const batteries = batteryLists(file).fitted;
	const batteryList = batteries.length
		? `<h2>Battery</h2>
<ul>${batteries
				.map((b) => {
					const last = sortedReadings(b).at(-1);
					const parts = [
						b.model || 'Battery',
						BATTERY_KIND_LABELS[b.kind],
						b.fittedDate && `fitted ${formatDate(b.fittedDate)}`,
						last && `${formatNumber(last.volts, 2)} V resting on ${formatDate(last.date)}`
					].filter(Boolean);
					const notes = options.notes && b.notes ? `<div class="notes">${e(b.notes)}</div>` : '';
					return `<li>${e(parts.join(' · '))}${notes}</li>`;
				})
				.join('')}</ul>`
		: '';

	const readings = [...file.odometer].sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km);
	const odometerTable =
		options.odometer && readings.length
			? `<h2>Odometer readings</h2>
<table class="plain">
<thead><tr><th>Date</th><th class="num">${unit === 'mi' ? 'Miles' : 'Km'}</th></tr></thead>
<tbody>
${readings.map((r) => `<tr><td class="nowrap">${e(formatDate(r.date))}</td><td class="num">${e(formatDistance(r.km, unit))}</td></tr>`).join('\n')}
</tbody>
</table>`
			: '';

	const services = [...file.services].sort(
		(a, b) => b.date.localeCompare(a.date) || (b.km ?? 0) - (a.km ?? 0)
	);
	const total = services.reduce((sum, s) => sum + (s.cost ?? 0), 0);
	const first = services.at(-1)?.date;

	const rows = services
		.map((s) => {
			const date = `${s.dateEstimated ? '≈ ' : ''}${formatDate(s.date)}`;
			const km = s.km !== undefined ? formatDistance(s.km, unit) : '';
			const notes = options.notes && s.notes ? `<div class="notes">${e(s.notes)}</div>` : '';
			// A titled service ("Winter service") lists the tasks it covered underneath.
			const covered = s.title ? s.taskIds.flatMap((id) => tasksById.get(id)?.name ?? []) : [];
			const tasks = covered.length ? `<div class="tasks">${e(covered.join(', '))}</div>` : '';
			// Receipts and photos are named, not shown: they travel in the Wrenchlog file.
			const files = s.attachments.length
				? `<div class="files">Receipts and photos: ${e(s.attachments.map((x) => x.name).join(', '))}</div>`
				: '';
			const cost = options.costs
				? `<td class="num">${s.cost !== undefined ? e(formatMoney(s.cost, currency)) : ''}</td>`
				: '';
			return `<tr><td class="nowrap">${e(date)}</td><td class="num nowrap">${e(km)}</td><td>${e(serviceTitle(s, file.tasks))}${tasks}${notes}${files}</td><td>${e(doneBy(s))}</td>${cost}</tr>`;
		})
		.join('\n');

	const summary = services.length
		? `${services.length} ${services.length === 1 ? 'service' : 'services'} since ${formatDate(first!)}` +
			(options.costs && total > 0 ? ` · ${formatMoney(total, currency)} in total` : '')
		: scheduled.some((i) => i.schedule.lastDone.date || i.schedule.lastDone.km !== undefined)
			? 'No services in the log yet: the schedule above says when each job was last done.'
			: 'No services recorded yet.';

	return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(v.name)} · Service history</title>
<style>
	* { box-sizing: border-box; }
	body { margin: 0; font: 15px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #1f1d1a; background: #fff; }
	main { max-width: 820px; margin: 0 auto; padding: 32px 20px 48px; }
	h1 { font-size: 26px; margin: 0 0 2px; }
	h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: #6b655c; margin: 28px 0 8px; }
	.sub { color: #6b655c; margin: 0; }
	dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 16px; margin: 0; }
	dt { color: #6b655c; }
	dd { margin: 0; font-variant-numeric: tabular-nums; }
	ul { margin: 0; padding-left: 18px; }
	table { width: 100%; border-collapse: collapse; }
	th, td { text-align: left; vertical-align: top; padding: 7px 8px 7px 0; border-bottom: 1px solid #e6e1d8; }
	th { font-size: 12px; color: #6b655c; font-weight: 600; }
	.num { text-align: right; font-variant-numeric: tabular-nums; }
	.nowrap { white-space: nowrap; }
	.notes { color: #6b655c; font-size: 13px; white-space: pre-line; margin-top: 2px; }
	.tasks { font-size: 13px; margin-top: 2px; }
	.files { color: #6b655c; font-size: 13px; margin-top: 2px; overflow-wrap: anywhere; }
	.overdue { color: #a33a1f; }
	.summary { color: #6b655c; margin: 8px 0 0; }
	footer { margin-top: 36px; color: #8a8378; font-size: 12px; }
	.hint { background: #f6f3ee; border-radius: 8px; padding: 8px 12px; font-size: 13px; color: #6b655c; margin: 0 0 20px; }
	@media print { .hint { display: none; } main { padding: 0; } tr { break-inside: avoid; } }
	@media (max-width: 560px) { .services th:nth-child(4), .services td:nth-child(4) { display: none; } }
</style>
</head>
<body>
<main>
<p class="hint">To save it as a PDF, use your browser's Print and choose Save as PDF.</p>
<h1>${e(v.name)}</h1>
<p class="sub">Service history · ${e(formatDate(today))}</p>
${details.length ? `<h2>Vehicle</h2>\n<dl>${details.map(([k, val]) => `<dt>${e(k)}</dt><dd>${e(val)}</dd>`).join('')}</dl>` : ''}
${taskList('Overdue', overdue)}
${taskList('Coming up', ahead)}
${scheduleTable}
<h2>Services</h2>
${
	services.length
		? `<table class="services">
<thead><tr><th>Date</th><th class="num">${unit === 'mi' ? 'Miles' : 'Km'}</th><th>Work done</th><th>By</th>${options.costs ? '<th class="num">Cost</th>' : ''}</tr></thead>
<tbody>
${rows}
</tbody>
</table>`
		: ''
}
<p class="summary">${e(summary)}</p>
${tyreTable}
${batteryList}
${odometerTable}
<footer>Made with Wrenchlog on ${e(formatDate(today))} from the owner's own records.</footer>
</main>
</body>
</html>
`;
}
