import { describe, expect, it } from 'vitest';
import { vehicleFileSchema, VEHICLE_SCHEMA_VERSION } from '../schemas/vehicle';
import { checkPdf, DocumentError, fingerprint, forgetDocument } from './documents';

const T = '2027-01-01T00:00:00.000Z';

describe('documents', () => {
	it('accepts PDFs only', () => {
		expect(() => checkPdf(new TextEncoder().encode('%PDF-1.7 made up'))).not.toThrow();
		expect(() => checkPdf(new TextEncoder().encode('<html>'))).toThrow(DocumentError);
		expect(() => checkPdf(new Uint8Array())).toThrow(DocumentError);
		expect(fingerprint(new Uint8Array([1]))).toMatch(/^[0-9a-f]{64}$/);
	});

	it('forgets a document but keeps the blocks that open it', () => {
		const base = { sectionId: null, order: 0, createdAt: T, updatedAt: T };
		const file = vehicleFileSchema.parse({
			schemaVersion: VEHICLE_SCHEMA_VERSION,
			vehicle: { id: 'v', type: 'car', name: 'Test car', createdAt: T, updatedAt: T },
			documents: [
				{
					id: 'd1',
					title: 'Manual',
					fileName: 'm.pdf',
					pageCount: 2,
					fingerprint: 'a'.repeat(64),
					createdAt: T
				}
			],
			blocks: [
				{ ...base, id: 'b1', type: 'manualPage', documentId: 'd1', page: 2 },
				{ ...base, id: 'b2', type: 'note', text: 'x', source: { documentId: 'd1', page: 1 } }
			]
		});
		forgetDocument(file, 'd1');
		expect(file.documents).toEqual([]);
		expect(file.blocks.map((b) => b.id)).toEqual(['b1', 'b2']);
		expect(file.blocks[1].source).toBeUndefined();
	});
});
