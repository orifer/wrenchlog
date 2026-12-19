import { describe, expect, it } from 'vitest';
import { blockSchema, type Block } from '../schemas/notebook';
import { vehicleFileSchema, VEHICLE_SCHEMA_VERSION } from '../schemas/vehicle';
import {
	blockTitle,
	fold,
	formatTable,
	formatValues,
	inlineReferences,
	parseTable,
	parseTags,
	parseValues,
	referencedIds,
	search,
	sortBlocks,
	stepParts,
	valueReference,
	valueSummary
} from './notebook';

// Made-up example data only.
const T = '2027-01-01T00:00:00.000Z';
const block = (b: Record<string, unknown>): Block =>
	blockSchema.parse({ sectionId: null, order: 0, createdAt: T, updatedAt: T, ...b });

const torque = block({
	id: 'v1',
	type: 'value',
	title: 'Spindle nut',
	unit: 'Nm',
	values: [{ value: '110' }]
});
const pressure = block({
	id: 'v2',
	type: 'value',
	title: 'Tyre pressure',
	unit: 'bar',
	values: [
		{ conditions: ['front'], value: '2.3' },
		{ conditions: ['rear', 'winter'], value: '2.7' }
	]
});
const steps = block({
	id: 's1',
	type: 'steps',
	title: 'Rear wheel',
	steps: [{ text: 'Loosen the nut' }, { text: `Tighten to ${valueReference('v1')}, then check` }]
});

describe('values', () => {
	it('summarises single and conditional values', () => {
		expect(valueSummary(torque as Extract<Block, { type: 'value' }>)).toBe('110 Nm');
		expect(valueSummary(pressure as Extract<Block, { type: 'value' }>)).toBe(
			'front 2.3 · rear, winter 2.7 bar'
		);
	});

	it('reads and writes the one-per-line format', () => {
		const values = parseValues('IN: 0.10–0.20\nEX: 0.20–0.30\n\n');
		expect(values).toEqual([
			{ conditions: ['IN'], value: '0.10–0.20' },
			{ conditions: ['EX'], value: '0.20–0.30' }
		]);
		expect(parseValues('winter, solo: 2.4')).toEqual([
			{ conditions: ['winter', 'solo'], value: '2.4' }
		]);
		expect(parseValues('25')).toEqual([{ conditions: [], value: '25' }]);
		// A time is a value, not a condition.
		expect(parseValues('10:30')).toEqual([{ conditions: [], value: '10:30' }]);
		expect(parseValues(formatValues(values))).toEqual(values);
	});
});

describe('tables', () => {
	it('reads | separated text and pasted spreadsheet rows', () => {
		expect(parseTable('Season | Front | Rear\nSummer | 2.3 | 2.6\nWinter | 2.4')).toEqual({
			columns: ['Season', 'Front', 'Rear'],
			rows: [
				['Summer', '2.3', '2.6'],
				['Winter', '2.4', '']
			]
		});
		expect(parseTable('| a | b |\n| 1 | 2 |')).toEqual({ columns: ['a', 'b'], rows: [['1', '2']] });
		expect(parseTable('a\tb\n1\t2')).toEqual({ columns: ['a', 'b'], rows: [['1', '2']] });
		expect(parseTable('')).toEqual({ columns: [], rows: [] });
		const t = parseTable('a | b\n1 | 2');
		expect(parseTable(formatTable(t.columns, t.rows))).toEqual(t);
		// An empty top-left cell, as pasted from a spreadsheet, keeps the columns in place.
		const labelled = parseTable('\tFront\tRear\nSolo\t2.5\t2.9');
		expect(labelled).toEqual({ columns: ['', 'Front', 'Rear'], rows: [['Solo', '2.5', '2.9']] });
		// …and survives being edited and saved, even with the form trimming the text.
		const edited = formatTable(labelled.columns, labelled.rows).trim();
		expect(parseTable(edited)).toEqual(labelled);
		// A "|" inside a cell round-trips.
		const piped = { columns: ['Size', 'Note'], rows: [['M8', 'A | B']] };
		expect(parseTable(formatTable(piped.columns, piped.rows))).toEqual(piped);
	});
});

describe('steps and references', () => {
	it('shows referenced values with their current value', () => {
		expect(stepParts(steps.type === 'steps' ? steps.steps[1].text : '', [torque, steps])).toEqual([
			{ kind: 'text', text: 'Tighten to ' },
			{ kind: 'value', blockId: 'v1', title: 'Spindle nut', text: '110 Nm' },
			{ kind: 'text', text: ', then check' }
		]);
		expect(stepParts(valueReference('gone'), [])).toEqual([{ kind: 'missing', blockId: 'gone' }]);
		expect(referencedIds(steps)).toEqual(['v1']);
	});

	it('writes the value into steps before the value block is deleted', () => {
		const blocks = [torque, structuredClone(steps)];
		inlineReferences(blocks, torque as Extract<Block, { type: 'value' }>);
		const after = blocks[1];
		expect(after.type === 'steps' && after.steps[1].text).toBe('Tighten to 110 Nm, then check');
	});
});

describe('titles, tags and order', () => {
	it('gives untitled notes and links a heading', () => {
		expect(blockTitle(block({ id: 'n', type: 'note', text: 'Check the bearing\nnext time' }))).toBe(
			'Check the bearing'
		);
		expect(blockTitle(block({ id: 'i', type: 'image', imageId: 'x', caption: 'Fuse box' }))).toBe(
			'Fuse box'
		);
		expect(blockTitle(block({ id: 'l', type: 'link', url: 'https://www.example.com/video' }))).toBe(
			'example.com'
		);
	});

	it('splits tags and drops repeats', () => {
		expect(parseTags('torque, Rear wheel, torque ,, rear wheel')).toEqual(['torque', 'Rear wheel']);
	});

	it('sorts by section, unsorted last', () => {
		const a = block({ id: 'a', type: 'note', text: 'a', sectionId: 'x', order: 1 });
		const b = block({ id: 'b', type: 'note', text: 'b', sectionId: 'y', order: 0 });
		const c = block({ id: 'c', type: 'note', text: 'c', sectionId: null, order: 0 });
		const d = block({ id: 'd', type: 'note', text: 'd', sectionId: 'x', order: 0 });
		const sections = [
			{ id: 'y', name: 'Y', order: 0 },
			{ id: 'x', name: 'X', order: 1 }
		];
		expect(sortBlocks([a, b, c, d], sections).map((x) => x.id)).toEqual(['b', 'd', 'a', 'c']);
	});
});

describe('search', () => {
	const file = vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: { id: 'v', type: 'motorcycle', name: 'Test', createdAt: T, updatedAt: T },
		groups: [{ id: 'g', name: 'Brakes', order: 0 }],
		tasks: [{ id: 't1', groupId: 'g', name: 'Brake fluid – renew', order: 0 }],
		services: [
			{ id: 'r1', date: '2027-02-01', title: 'Cambio líquido frenos' },
			{ id: 'r2', date: '2027-03-01', taskIds: ['t1'] }
		],
		blocks: [torque, pressure, steps]
	});

	it('ignores case and accents, and needs every word', () => {
		expect(fold('Líquido FRENOS')).toBe('liquido frenos');
		expect(search(file, 'LIQUIDO').serviceIds).toEqual(['r1']);
		expect(search(file, 'brakes').taskIds).toEqual(['t1']);
		expect(search(file, 'rear winter').blocks.map((b) => b.id)).toEqual(['v2']);
		expect(search(file, 'rear summer').blocks).toEqual([]);
	});

	it('finds a service by the tasks it covered', () => {
		expect(search(file, 'fluid').serviceIds).toEqual(['r2']);
	});

	it('finds steps by the values they show', () => {
		expect(search(file, '110').blocks.map((b) => b.id)).toEqual(['v1', 's1']);
	});

	it('finds nothing for an empty query', () => {
		expect(search(file, '   ')).toEqual({
			blocks: [],
			taskIds: [],
			serviceIds: [],
			partIds: [],
			toolIds: []
		});
	});
});
