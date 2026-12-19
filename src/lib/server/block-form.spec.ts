import { describe, expect, it } from 'vitest';
import { vehicleFileSchema, VEHICLE_SCHEMA_VERSION } from '../schemas/vehicle';
import { blockValues, buildBlock, NEW_SECTION, readBlockFields } from './block-form';
import { readForm } from './form';

// Made-up example data only.
const T = '2027-01-01T00:00:00.000Z';
function file() {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: { id: 'v', type: 'motorcycle', name: 'Test', createdAt: T, updatedAt: T },
		tasks: [{ id: 't1', groupId: null, name: 'Oil', order: 0 }],
		sections: [{ id: 'sec', name: 'Engine', order: 0 }]
	});
}
function form(fields: Record<string, string | string[]>) {
	const data = new FormData();
	for (const [k, v] of Object.entries(fields)) for (const x of [v].flat()) data.append(k, x);
	return readForm(data);
}

describe('block form', () => {
	it('builds a value block with tags, a section and task links', () => {
		const f = form({
			title: 'Drain plug',
			values: '25',
			unit: 'Nm',
			tags: 'torque, oil',
			section: 'sec',
			pinned: 'on',
			tasks: ['t1', 'not-a-task']
		});
		const fields = readBlockFields(f, 'value');
		expect(f.ok()).toBe(true);
		const v = file();
		const block = buildBlock(v, fields);
		expect(block).toMatchObject({
			type: 'value',
			title: 'Drain plug',
			unit: 'Nm',
			values: [{ conditions: [], value: '25' }],
			tags: ['torque', 'oil'],
			sectionId: 'sec',
			pinned: true,
			taskIds: ['t1'],
			order: 0
		});
		expect(blockValues(block)).toMatchObject({
			title: 'Drain plug',
			values: '25',
			unit: 'Nm',
			tags: 'torque, oil'
		});
	});

	it('requires a title where one is needed, and the content', () => {
		const f = form({ values: '' });
		readBlockFields(f, 'value');
		expect(f.errors.title).toBe('Enter a title');
		expect(f.errors.values).toBe('Enter a value');
		const note = form({ text: 'Just a note' });
		readBlockFields(note, 'note');
		expect(note.ok()).toBe(true);
	});

	it('creates a new section, or reuses one with the same name', () => {
		const v = file();
		const a = buildBlock(
			v,
			readBlockFields(form({ text: 'a', section: NEW_SECTION, newSection: 'Wheels' }), 'note')
		);
		const b = buildBlock(
			v,
			readBlockFields(form({ text: 'b', section: NEW_SECTION, newSection: 'wheels' }), 'note')
		);
		expect(v.sections.map((s) => s.name)).toEqual(['Engine', 'Wheels']);
		expect(a.sectionId).toBe(b.sectionId);
	});

	it('numbers steps itself and keeps checklist ticks on edit', () => {
		const v = file();
		const s = buildBlock(
			v,
			readBlockFields(form({ title: 'Job', steps: '1. Loosen\n2) Remove\n\nRefit' }), 'steps')
		);
		expect(s.type === 'steps' && s.steps.map((x) => x.text)).toEqual(['Loosen', 'Remove', 'Refit']);

		const list = buildBlock(
			v,
			readBlockFields(form({ title: 'Bring', items: 'Stand\nGloves' }), 'checklist')
		);
		if (list.type !== 'checklist') throw new Error('expected a checklist');
		list.items[0].done = true;
		const edited = buildBlock(
			v,
			readBlockFields(form({ title: 'Bring', items: 'Stand\nTorque wrench' }), 'checklist', list),
			list
		);
		expect(edited.type === 'checklist' && edited.items).toEqual([
			{ text: 'Stand', done: true },
			{ text: 'Torque wrench', done: false }
		]);
		expect(edited.id).toBe(list.id);
	});

	it('adds https to a bare web address and refuses other schemes', () => {
		const ok = form({ url: 'example.com/how-to' });
		const fields = readBlockFields(ok, 'link');
		expect(fields.content.url).toBe('https://example.com/how-to');
		const bad = form({ url: 'javascript:alert(1)' });
		readBlockFields(bad, 'link');
		expect(bad.errors.url).toMatch(/https/);
	});

	it('reads a pasted table', () => {
		const f = form({ title: 'Pressures', table: 'Season\tFront\nSummer\t2.3' });
		const fields = readBlockFields(f, 'table');
		expect(fields.content).toMatchObject({
			columns: ['Season', 'Front'],
			rows: [['Summer', '2.3']]
		});
	});

	it('keeps the empty first cell of a pasted table with row labels', () => {
		const f = form({ title: 'Pressures', table: '\tFront\tRear\nSolo\t2.5\t2.9\n' });
		expect(readBlockFields(f, 'table').content).toMatchObject({
			columns: ['', 'Front', 'Rear'],
			rows: [['Solo', '2.5', '2.9']]
		});
	});
});

describe('manual page blocks', () => {
	const doc = {
		id: 'd1',
		title: 'Manual',
		fileName: 'm.pdf',
		pageCount: 10,
		pageLabels: [{ fromPage: 3, toPage: 10, prefix: '1.', start: 1 }],
		fingerprint: 'a'.repeat(64),
		createdAt: T
	};

	it('reads the page by its printed number', () => {
		const f = form({ document: 'd1', page: '1.4' });
		const fields = readBlockFields(f, 'manualPage', undefined, [doc]);
		expect(f.ok()).toBe(true);
		expect(fields.content).toMatchObject({ type: 'manualPage', documentId: 'd1', page: 6 });
		const block = buildBlock(file(), fields);
		expect(blockValues(block, [doc])).toMatchObject({ document: 'd1', page: '1.4' });
	});

	it('refuses pages and documents that are not there', () => {
		const f = form({ document: 'd1', page: '40' });
		readBlockFields(f, 'manualPage', undefined, [doc]);
		expect(f.errors.page).toBeTruthy();
		const g = form({ document: 'gone', page: '1' });
		readBlockFields(g, 'manualPage', undefined, [doc]);
		expect(g.errors.document).toBeTruthy();
	});
});

describe('blocks taken from a manual page', () => {
	const doc = {
		id: 'd1',
		title: 'Manual',
		fileName: 'm.pdf',
		pageCount: 10,
		pageLabels: [],
		fingerprint: 'a'.repeat(64),
		createdAt: T
	};

	it('keeps the page as the source', () => {
		const f = form({ title: 'Drain plug', values: '25', sourceDocument: 'd1', sourcePage: '4' });
		const fields = readBlockFields(f, 'value', undefined, [doc]);
		expect(f.ok()).toBe(true);
		expect(buildBlock(file(), fields).source).toEqual({ documentId: 'd1', page: 4 });
	});

	it('ignores a source that is not there, and keeps an existing one when editing', () => {
		for (const [sourceDocument, sourcePage] of [
			['gone', '4'],
			['d1', '40'],
			['d1', 'x']
		]) {
			const f = form({ title: 'X', values: '1', sourceDocument, sourcePage });
			expect(readBlockFields(f, 'value', undefined, [doc]).source).toBeUndefined();
			expect(f.ok()).toBe(true);
		}
		const v = file();
		const first = buildBlock(
			v,
			readBlockFields(
				form({ title: 'X', values: '1', sourceDocument: 'd1', sourcePage: '2' }),
				'value',
				undefined,
				[doc]
			)
		);
		const edited = buildBlock(
			v,
			readBlockFields(form({ title: 'Y', values: '2' }), 'value', first, [doc]),
			first
		);
		expect(edited.source).toEqual({ documentId: 'd1', page: 2 });
	});

	it('refuses what the stored format would refuse', () => {
		const long = 'x'.repeat(81);
		const table = form({ title: 'T', table: `${long}\tB\n1\t2` });
		readBlockFields(table, 'table');
		expect(table.errors.table).toMatch(/column name under 80/);

		const value = form({ title: 'V', values: 'a, b, c, d, e, f, g, h, i, j, k: 5' });
		readBlockFields(value, 'value');
		expect(value.errors.values).toMatch(/at most 10 conditions/);

		const link = form({ title: 'L', url: `example.com/${'a'.repeat(1985)}` });
		readBlockFields(link, 'link');
		expect(link.errors.url).toMatch(/2,000 characters/);
	});
});
