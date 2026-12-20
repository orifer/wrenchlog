import { describe, expect, it } from 'vitest';
import { readTyreFields, readTyreSet } from './component-form';
import { readForm } from './form';

// Made-up example data only.
function form(fields: Record<string, string | string[]>) {
	const data = new FormData();
	for (const [k, v] of Object.entries(fields)) {
		if (Array.isArray(v)) for (const one of v) data.append(k, one);
		else data.append(k, v);
	}
	return readForm(data);
}

describe('the tyre form', () => {
	const TODAY = '2026-12-19';

	it('reads an ordinary tyre', () => {
		const f = form({ position: 'Rear', dot: '3516', fittedDate: '2024-06-01', fittedKm: '31000' });
		expect(readTyreFields(f, TODAY)).toMatchObject({
			position: 'Rear',
			dot: '3516',
			fittedKm: 31_000
		});
	});

	it('refuses a DOT week and dates still to come', () => {
		const f = form({
			position: 'Front',
			dot: '2432',
			fittedDate: '2030-01-01',
			removedDate: '2031-01-01'
		});
		expect(readTyreFields(f, TODAY)).toBeUndefined();
		expect(f.errors.dot).toContain('still to come');
		expect(f.errors.fittedDate).toBe("The date can't be in the future");
		expect(f.errors.removedDate).toBe("The date can't be in the future");
	});
});

describe('fitting a set', () => {
	const TODAY = '2026-12-19';
	const CAR = ['Front left', 'Front right', 'Rear left', 'Rear right', 'Spare'];

	it('makes a tyre for each ticked place, with its own size and DOT', () => {
		const f = form({
			positions: ['Front left', 'Front right'],
			size0: '205/55 R16',
			dot0: '1226',
			size1: '205/55 R16',
			dot1: '1326',
			size2: '215/50 R16',
			brand: 'Acme',
			fittedDate: '2026-12-01',
			fittedKm: '61000'
		});
		const set = readTyreSet(f, CAR, TODAY);
		expect(set).toHaveLength(2);
		expect(set?.[0]).toMatchObject({
			position: 'Front left',
			brand: 'Acme',
			size: '205/55 R16',
			dot: '1226',
			fittedKm: 61_000
		});
		expect(set?.[1]).toMatchObject({ position: 'Front right', dot: '1326' });
	});

	it('wants at least one place, and a good DOT in each', () => {
		const none = form({ brand: 'Acme' });
		expect(readTyreSet(none, CAR, TODAY)).toBeUndefined();
		expect(none.errors.positions).toContain('Tick');

		const bad = form({ positions: ['Rear right'], dot3: '9926' });
		expect(readTyreSet(bad, CAR, TODAY)).toBeUndefined();
		expect(bad.errors.dot3).toContain('four digits');
	});

	it("takes the car's own places in the single tyre form too", () => {
		const f = form({ position: 'Rear right' });
		expect(readTyreFields(f, TODAY)?.position).toBe('Rear right');
	});
});
