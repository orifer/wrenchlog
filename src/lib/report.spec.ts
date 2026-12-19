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
		{ id: 'chain', groupId: null, name: 'Chain', intervalKm: 1000, order: 1 }
	],
	services: [
		{ id: 's1', date: '2026-04-02', km: 10_000, taskIds: ['oil'], cost: 80.5, diy: true },
		{
			id: 's2',
			date: '2027-05-20',
			km: 16_000,
			taskIds: ['chain'],
			cost: 20,
			vendor: 'Shop "Fast"',
			notes: '<script>alert(1)</script>'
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
		options: { costs: true, notes: true, fullVin: false, ...options }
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
		expect(html.indexOf('Chain</td>')).toBeLessThan(html.indexOf('Oil &amp; filter</td>'));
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

	it('has no scripts or outside resources', () => {
		const html = report();
		expect(html).not.toMatch(/<script|<link|src=|https?:\/\//);
		expect(reportFileName('test-bike', TODAY)).toBe('test-bike-service-history-2027-06-01.html');
	});
});
