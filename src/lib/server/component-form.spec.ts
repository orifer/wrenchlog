import { describe, expect, it } from 'vitest';
import { readTyreFields } from './component-form';
import { readForm } from './form';

// Made-up example data only.
function form(fields: Record<string, string>) {
	const data = new FormData();
	for (const [k, v] of Object.entries(fields)) data.append(k, v);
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
