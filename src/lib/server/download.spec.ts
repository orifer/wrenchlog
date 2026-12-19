import { describe, expect, it } from 'vitest';
import { contentDisposition } from './download';

describe('contentDisposition', () => {
	it('keeps spaces and accents in the name', () => {
		expect(contentDisposition('inline', 'Manual de taller.pdf')).toBe(
			`inline; filename="Manual de taller.pdf"; filename*=UTF-8''Manual%20de%20taller.pdf`
		);
		expect(contentDisposition('attachment', 'Revisión "2027".pdf')).toBe(
			`attachment; filename="Revision 2027.pdf"; filename*=UTF-8''Revisi%C3%B3n%20%222027%22.pdf`
		);
	});
});
