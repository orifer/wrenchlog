/**
 * The service history report: one self-contained HTML page to hand to a buyer.
 * Inline styles, no scripts, fonts or images, so it opens anywhere and prints
 * to PDF from any browser. Everything the owner typed is escaped.
 */

import { serviceTitle, type Overview } from './domain/overview.js';
import { formatDate, formatDistance, formatMoney } from './format.js';
import type { ServiceRecord, VehicleFile } from './schemas/vehicle.js';
import { statusLine } from './status.js';
import type { Units } from './units.js';

export interface ReportOptions {
	costs: boolean;
	notes: boolean;
	fullVin: boolean;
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
			const cost = options.costs
				? `<td class="num">${s.cost !== undefined ? e(formatMoney(s.cost, currency)) : ''}</td>`
				: '';
			return `<tr><td class="nowrap">${e(date)}</td><td class="num nowrap">${e(km)}</td><td>${e(serviceTitle(s, file.tasks))}${notes}</td><td>${e(doneBy(s))}</td>${cost}</tr>`;
		})
		.join('\n');

	const summary = services.length
		? `${services.length} ${services.length === 1 ? 'service' : 'services'} since ${formatDate(first!)}` +
			(options.costs && total > 0 ? ` · ${formatMoney(total, currency)} in total` : '')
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
	.overdue { color: #a33a1f; }
	.summary { color: #6b655c; margin: 8px 0 0; }
	footer { margin-top: 36px; color: #8a8378; font-size: 12px; }
	.hint { background: #f6f3ee; border-radius: 8px; padding: 8px 12px; font-size: 13px; color: #6b655c; margin: 0 0 20px; }
	@media print { .hint { display: none; } main { padding: 0; } tr { break-inside: avoid; } }
	@media (max-width: 560px) { th:nth-child(4), td:nth-child(4) { display: none; } }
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
<h2>Services</h2>
${
	services.length
		? `<table>
<thead><tr><th>Date</th><th class="num">${unit === 'mi' ? 'Miles' : 'Km'}</th><th>Work done</th><th>By</th>${options.costs ? '<th class="num">Cost</th>' : ''}</tr></thead>
<tbody>
${rows}
</tbody>
</table>`
		: ''
}
<p class="summary">${e(summary)}</p>
<footer>Made with Wrenchlog on ${e(formatDate(today))} from the owner's own records.</footer>
</main>
</body>
</html>
`;
}
