import { describe, expect, it } from 'vitest';
import { overview } from './domain/overview';
import { buildReport, maskVin, reportFileName, type ReportOptions } from './report';
import { DEFAULT_SCHEDULE_SETTINGS } from './schemas/settings';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema } from './schemas/vehicle';
import { DEFAULT_UNITS, type Units } from './units';

// Made-up example data only.
const TODAY = '2027-06-01';
const file = vehicleFileSchema.parse({
	schemaVersion: VEHICLE_SCHEMA_VERSION,
	vehicle: {
		id: 'v1',
		type: 'motorcycle',
		name: 'Test <bike>',
		make: 'Acme',
		model: 'Roadster',
		year: 2019,
		vin: 'ABC12345678901234',
		licensePlate: '0000 XXX',
		createdAt: '2027-01-01T00:00:00.000Z',
		updatedAt: '2027-01-01T00:00:00.000Z'
	},
	odometer: [{ id: 'r1', date: '2027-06-01', km: 16_093 }],
	tasks: [
		{ id: 'oil', groupId: null, name: 'Oil & filter', intervalKm: 6000, order: 0 },
		{ id: 'chain', groupId: null, name: 'Chain', intervalKm: 1000, order: 1 },
		{
			id: 'coolant',
			groupId: null,
			name: 'Coolant',
			intervalMonths: 36,
			baseline: { date: '2025-09-01', km: 7000 },
			order: 2
		},
		{ id: 'plugs', groupId: null, name: 'Spark plugs', intervalKm: 24_000, order: 3 },
		{ id: 'old', groupId: null, name: 'Retired job', active: false, order: 4 }
	],
	tyres: [
		{
			id: 't1',
			position: 'Rear <b>',
			brand: 'Acme',
			size: '150/70 R17',
			dot: '1222',
			notes: 'Tyre note',
			tread: [
				{ id: 'd2', date: '2027-04-01', mm: 3.2 },
				{ id: 'd1', date: '2026-10-01', mm: 4.8 }
			]
		}
	],
	batteries: [
		{
			id: 'b1',
			model: 'Made-up 9 Ah',
			fittedDate: '2025-03-01',
			notes: 'Battery note',
			readings: [{ id: 'r1', date: '2027-05-01', volts: 12.71 }]
		}
	],
	services: [
		{
			id: 's1',
			date: '2026-04-02',
			km: 10_000,
			taskIds: ['oil', 'chain'],
			title: 'Spring service',
			cost: 80.5,
			diy: true
		},
		{
			id: 's2',
			date: '2027-05-20',
			km: 16_000,
			taskIds: ['chain'],
			cost: 20,
			vendor: 'Shop "Fast"',
			notes: '<script>alert(1)</script>',
			attachments: [
				{
					id: 'a1',
					name: '<b>invoice</b>.pdf',
					mediaType: 'application/pdf',
					bytes: 900,
					createdAt: '2027-05-20T10:00:00.000Z'
				},
				{
					id: 'a2',
					name: 'chain.jpg',
					mediaType: 'image/jpeg',
					bytes: 900,
					createdAt: '2027-05-20T10:00:00.000Z'
				}
			]
		}
	]
});

function report(options: Partial<ReportOptions> = {}, units: Units = DEFAULT_UNITS) {
	return buildReport({
		file,
		overview: overview(file, DEFAULT_SCHEDULE_SETTINGS, TODAY),
		today: TODAY,
		units,
		currency: 'EUR',
		options: { costs: true, notes: true, fullVin: false, odometer: true, ...options }
	});
}

describe('service history report', () => {
	it('escapes everything the owner typed', () => {
		const html = report();
		expect(html).not.toContain('<script>');
		expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
		expect(html).toContain('Test &lt;bike&gt;');
		expect(html).toContain('Shop &quot;Fast&quot;');
		expect(html).toContain('Oil &amp; filter');
	});

	it('lists the services newest first with a count and total', () => {
		const html = report();
		expect(html.indexOf('Chain</td><td>Shop')).toBeLessThan(html.indexOf('Spring service'));
		expect(html).toContain('2 services since');
		expect(html).toContain('€100.50 in total');
		expect(html).toContain('<td>Owner</td>');
	});

	it('leaves costs and notes out when asked', () => {
		const html = report({ costs: false, notes: false });
		expect(html).not.toContain('€');
		expect(html).not.toContain('>Cost<');
		expect(html).not.toContain('alert(1)');
	});

	it('masks the VIN unless the full one is asked for', () => {
		expect(report()).toContain(maskVin('ABC12345678901234'));
		expect(report()).not.toContain('ABC12345678901234');
		expect(report({ fullVin: true })).toContain('ABC12345678901234');
		expect(maskVin('ABC12345678901234')).toBe('•••••••••••••1234');
	});

	it('shows distances in the chosen unit and what is coming up', () => {
		const html = report({}, { ...DEFAULT_UNITS, distance: 'mi' });
		expect(html).toContain('10,000 mi');
		expect(html).toContain('<h2>Coming up</h2>');
		expect(html).toContain('<th class="num">Miles</th>');
	});

	it('lists overdue tasks under their own heading', () => {
		const html = report();
		const overdue = html.indexOf('<h2>Overdue</h2>');
		const ahead = html.indexOf('<h2>Coming up</h2>');
		expect(overdue).toBeGreaterThan(-1);
		expect(overdue).toBeLessThan(html.indexOf('<li class="overdue">Oil &amp; filter'));
		expect(html.indexOf('<li class="overdue">Oil &amp; filter')).toBeLessThan(ahead);
		expect(ahead).toBeLessThan(html.indexOf('<li>Chain'));
	});

	it('lists the tasks a titled service covered', () => {
		expect(report()).toContain('Spring service<div class="tasks">Oil &amp; filter, Chain</div>');
	});

	it('names the receipts and photos kept with a service', () => {
		expect(report()).toContain(
			'<div class="files">Receipts and photos: &lt;b&gt;invoice&lt;/b&gt;.pdf, chain.jpg</div>'
		);
	});

	it('has the schedule with when each active task was last done', () => {
		const html = report();
		const table = html.slice(
			html.indexOf('<h2>Maintenance schedule</h2>'),
			html.indexOf('<h2>Services</h2>')
		);
		expect(table).toContain(
			'<td>Coolant</td><td class="nowrap">3 years</td><td class="nowrap">1 Sept 2025 · 7,000 km</td>'
		);
		expect(table).toContain(
			'<td>Spark plugs</td><td class="nowrap">24,000 km</td><td class="nowrap">Not recorded</td>'
		);
		expect(table).toContain(
			'<td>Chain</td><td class="nowrap">1,000 km</td><td class="nowrap">20 May 2027 · 16,000 km</td>'
		);
		expect(table).not.toContain('Retired job');
	});

	it('shows the tyres and battery, their notes only with notes', () => {
		const html = report();
		expect(html).toContain('<td>Rear &lt;b&gt;</td>');
		expect(html).toContain('Acme · 150/70 R17');
		expect(html).toContain('DOT 1222 · 5 years old');
		expect(html).toContain('Acme · 150/70 R17 · tread 3.2 mm on 1 Apr 2027');
		expect(html).toContain(
			'Made-up 9 Ah · 12 V lead-acid · fitted 1 Mar 2025 · 12.71 V resting on 1 May 2027'
		);
		expect(html).toContain('Tyre note');
		const without = report({ notes: false });
		expect(without).not.toContain('Tyre note');
		expect(without).not.toContain('Battery note');
	});

	it('adds the odometer readings when asked', () => {
		expect(report()).toContain('<h2>Odometer readings</h2>');
		expect(report({ odometer: false })).not.toContain('<h2>Odometer readings</h2>');
	});

	it('says when work is known only from last-done entries', () => {
		const html = buildReport({
			file: { ...file, services: [] },
			overview: overview({ ...file, services: [] }, DEFAULT_SCHEDULE_SETTINGS, TODAY),
			today: TODAY,
			units: DEFAULT_UNITS,
			currency: 'EUR',
			options: { costs: true, notes: true, fullVin: false, odometer: true }
		});
		expect(html).toContain('No services in the log yet');
	});

	it('has no scripts or outside resources', () => {
		const html = report();
		expect(html).not.toMatch(/<script|<link|src=|https?:\/\//);
		expect(reportFileName('test-bike', TODAY)).toBe('test-bike-service-history-2027-06-01.html');
	});
});
