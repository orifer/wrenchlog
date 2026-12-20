import { describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { EXPORT_PARTS, leftOutParts, withoutParts } from './export-parts';
import { exportVehicle, readImport } from './transfer';

// Made-up example data only. Each private thing carries a sentinel to search for.
const T = '2027-01-01T00:00:00.000Z';
const MONEY = 4321.5;

function sample(): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v1',
			type: 'car',
			name: 'Test car',
			notes: 'SECRET-vehicle-note',
			maintenanceBudget: MONEY,
			workshopPrice: MONEY,
			createdAt: T,
			updatedAt: T
		},
		odometer: [{ id: 'r1', date: '2027-02-01', km: 1200, note: 'SECRET-reading-note' }],
		tasks: [{ id: 't1', groupId: null, name: 'Oil', intervalKm: 8000, order: 0 }],
		services: [
			{
				id: 's1',
				date: '2027-02-01',
				km: 1200,
				taskIds: ['t1'],
				notes: 'SECRET-service-note',
				cost: MONEY,
				vendor: 'Made-up Garage',
				attachments: [
					{ id: 'a1', name: 'invoice.pdf', mediaType: 'application/pdf', bytes: 9, createdAt: T }
				]
			}
		],
		costs: [
			{ id: 'c1', category: 'Insurance', amount: MONEY, date: '2027-01-05', notes: 'SECRET-cost' }
		],
		parts: [{ id: 'p1', name: 'Oil filter', price: MONEY, notes: 'SECRET-part-note' }],
		tools: [{ id: 'k1', name: 'SECRET-tool', owned: false, price: MONEY }],
		tyres: [
			{
				id: 'y1',
				position: 'Front left',
				notes: 'SECRET-tyre-note',
				tread: [{ id: 'tr1', date: '2027-02-01', mm: 4.5, note: 'SECRET-tread' }]
			}
		],
		batteries: [
			{
				id: 'b1',
				notes: 'SECRET-battery-note',
				readings: [{ id: 'br1', date: '2027-02-01', volts: 12.6, note: 'SECRET-volts' }]
			}
		]
	});
}

const pdf = new TextEncoder().encode('%PDF-1.4\nmade-up\n%%EOF');

describe('which parts an export leaves out', () => {
	it('sends everything from a plain link', () => {
		expect(leftOutParts(new URLSearchParams(''))).toEqual(new Set());
		expect(leftOutParts(new URLSearchParams('documents=0'))).toEqual(new Set(['documents']));
	});

	it('leaves out the unticked boxes of the export page', () => {
		const ticked = new URLSearchParams('picked=1&include=tools&include=documents');
		expect(leftOutParts(ticked)).toEqual(new Set(['costs', 'notes', 'attachments']));
		expect(leftOutParts(new URLSearchParams('picked=1'))).toEqual(new Set(EXPORT_PARTS));
	});
});

describe('an export without private things', () => {
	it('keeps everything when nothing is left out', () => {
		expect(withoutParts(sample(), new Set())).toEqual(sample());
	});

	it('leaves no trace of what is left out, and never changes the stored file', () => {
		const file = sample();
		const copy = withoutParts(file, new Set(['costs', 'tools', 'notes', 'attachments']));
		const text = JSON.stringify(copy);
		expect(text).not.toContain('SECRET');
		expect(text).not.toContain(String(MONEY));
		expect(text).not.toContain('invoice.pdf');
		// What a buyer needs stays.
		expect(copy.services[0]).toMatchObject({ km: 1200, taskIds: ['t1'], vendor: 'Made-up Garage' });
		expect(copy.parts[0].name).toBe('Oil filter');
		expect(copy.tyres[0].position).toBe('Front left');
		// The stored vehicle is untouched.
		expect(file).toEqual(sample());
	});

	it('leaves out each part on its own', () => {
		const costs = JSON.stringify(withoutParts(sample(), new Set(['costs'])));
		expect(costs).not.toContain(String(MONEY));
		expect(costs).toContain('SECRET-service-note');
		expect(costs).toContain('SECRET-tool');
		const notes = JSON.stringify(withoutParts(sample(), new Set(['notes'])));
		expect(notes.match(/SECRET-[a-z-]+/g)).toEqual(['SECRET-tool']);
		expect(notes).toContain(String(MONEY));
		expect(withoutParts(sample(), new Set(['tools'])).tools).toEqual([]);
	});

	it('still imports', () => {
		const copy = withoutParts(sample(), new Set(EXPORT_PARTS));
		const { file, attachments } = readImport(
			JSON.stringify(exportVehicle(copy, 'dev', [], [], [{ id: 'a1', bytes: pdf }]))
		);
		expect(file.vehicle.name).toBe('Test car');
		expect(file.services[0].attachments).toEqual([]);
		expect(attachments).toEqual([]);
	});
});
