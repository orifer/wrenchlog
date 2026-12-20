import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { VEHICLE_SCHEMA_VERSION, vehicleFileSchema, type VehicleFile } from '../schemas/vehicle';
import { exportVehicle, ImportError, NOT_JSON, readImport } from './transfer';
import { exportStream, readImportStream } from './transfer-stream';

// Made-up example data only.
const T = '2027-01-01T00:00:00.000Z';
const png = Uint8Array.from([
	0x89,
	0x50,
	0x4e,
	0x47,
	0x0d,
	0x0a,
	0x1a,
	0x0a,
	...Array(1000).keys()
]);
const pdf = new TextEncoder().encode(`%PDF-1.4\n${'made-up page\n'.repeat(5000)}%%EOF`);
const receipt = new TextEncoder().encode('%PDF-1.4\nmade-up receipt\n%%EOF');

function vehicle(): VehicleFile {
	return vehicleFileSchema.parse({
		schemaVersion: VEHICLE_SCHEMA_VERSION,
		vehicle: {
			id: 'v1',
			type: 'motorcycle',
			name: 'Test "bike" ñ ✓ \\ /',
			createdAt: T,
			updatedAt: T
		},
		tasks: [{ id: 't1', groupId: null, name: 'Oil', order: 0, intervalKm: 6000 }],
		services: [
			{
				id: 's1',
				date: '2027-01-02',
				km: 100,
				taskIds: ['t1'],
				attachments: [
					{
						id: 'a1',
						name: 'Receipt "A".pdf',
						mediaType: 'application/pdf',
						bytes: receipt.length,
						createdAt: T
					},
					{ id: 'a2', name: 'lost.jpg', mediaType: 'image/jpeg', bytes: 5, createdAt: T }
				]
			}
		],
		images: [{ id: 'i1', mediaType: 'image/png', bytes: png.length, createdAt: T }],
		documents: [
			{
				id: 'd1',
				title: 'Manual',
				fileName: 'm.pdf',
				pageCount: 3,
				pageLabels: [],
				fingerprint: '0'.repeat(64),
				createdAt: T
			}
		],
		blocks: [
			{
				id: 'b1',
				type: 'image',
				imageId: 'i1',
				caption: 'Fuse box',
				sectionId: null,
				order: 0,
				title: '',
				tags: [],
				pinned: false,
				taskIds: [],
				createdAt: T,
				updatedAt: T
			}
		]
	});
}

/** A stream of `text` in pieces of `size` bytes, to cross every boundary. */
function pieces(text: string | Uint8Array, size: number): ReadableStream<Uint8Array> {
	const bytes = typeof text === 'string' ? new TextEncoder().encode(text) : text;
	let at = 0;
	return new ReadableStream({
		pull(controller) {
			if (at >= bytes.length) return controller.close();
			controller.enqueue(bytes.subarray(at, at + size));
			at += size;
		}
	});
}

let dir: string;
let staging: string;
beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), 'wl-stream-'));
	staging = join(dir, 'incoming');
	await writeFile(join(dir, 'i1.png'), png);
	await writeFile(join(dir, 'd1.pdf'), pdf);
	await writeFile(join(dir, 'a1'), receipt);
});
afterEach(async () => {
	await rm(dir, { recursive: true, force: true });
});

async function streamedExport(): Promise<string> {
	const stream = exportStream(
		vehicle(),
		'dev',
		[
			{ id: 'i1', path: join(dir, 'i1.png') },
			{ id: 'missing', path: join(dir, 'nope.png') }
		],
		[{ id: 'd1', path: join(dir, 'd1.pdf') }],
		[
			{ id: 'a1', path: join(dir, 'a1') },
			{ id: 'a2', path: join(dir, 'nope') }
		]
	);
	return new Response(stream).text();
}

describe('streamed export', () => {
	it('writes the same file as the in-memory export', async () => {
		const streamed = JSON.parse(await streamedExport()) as Record<string, unknown>;
		const reference = JSON.parse(
			JSON.stringify(
				exportVehicle(
					vehicle(),
					'dev',
					[{ id: 'i1', bytes: png }],
					[{ id: 'd1', bytes: pdf }],
					[{ id: 'a1', bytes: receipt }]
				)
			)
		) as Record<string, unknown>;
		expect({ ...streamed, exportedAt: '' }).toEqual({ ...reference, exportedAt: '' });
	});

	it('can be read by the in-memory import', async () => {
		const { file, images, documents, attachments } = readImport(await streamedExport());
		expect(file.vehicle.name).toBe('Test "bike" ñ ✓ \\ /');
		expect(images.map((i) => i.id)).toEqual(['i1']);
		expect(documents.map((d) => d.id)).toEqual(['d1']);
		expect(attachments.map((a) => a.id)).toEqual(['a1']);
		// The receipt whose file was missing is taken off the record.
		expect(file.services[0].attachments.map((a) => a.name)).toEqual(['Receipt "A".pdf']);
	});
});

describe('streamed import', () => {
	it('reads a file arriving a few bytes at a time and writes the files to disk', async () => {
		const text = await streamedExport();
		for (const size of [7, 4096]) {
			const { file, images, documents, attachments } = await readImportStream(
				pieces(text, size),
				staging
			);
			expect(file.vehicle.name).toBe('Test "bike" ñ ✓ \\ /');
			expect(file.blocks.map((b) => b.id)).toEqual(['b1']);
			expect([...(await readFile(images[0].path!))]).toEqual([...png]);
			expect([...(await readFile(documents[0].path!))]).toEqual([...pdf]);
			expect(attachments.map((a) => a.id)).toEqual(['a1']);
			expect([...(await readFile(attachments[0].path!))]).toEqual([...receipt]);
			expect(file.services[0].attachments.map((a) => a.id)).toEqual(['a1']);
			expect(images[0].bytes).toBeUndefined();
			await rm(staging, { recursive: true, force: true });
		}
	});

	it('reads older exports, compact or pretty-printed, and escaped characters', async () => {
		const exported = exportVehicle(vehicle(), 'dev', [{ id: 'i1', bytes: png }]);
		for (const text of [
			JSON.stringify(exported),
			JSON.stringify(exported, null, '\t'),
			// Hand-written: escaped slashes in the base64, keys in another order.
			JSON.stringify({ ...exported, images: [] }).replace(
				'"images":[]',
				`"images":[{"data":"${Buffer.from(png).toString('base64').replaceAll('/', '\\/')}","id":"\\u0069\\u0031"}]`
			)
		]) {
			const { images } = await readImportStream(pieces(text, 13), staging);
			expect(images.map((i) => i.id)).toEqual(['i1']);
			expect([...(await readFile(images[0].path!))]).toEqual([...png]);
			await rm(staging, { recursive: true, force: true });
		}
	});

	it('gives the same messages as the in-memory import', async () => {
		await expect(readImportStream(pieces('{"format": "wrench', 5), staging)).rejects.toThrow(
			NOT_JSON
		);
		await expect(readImportStream(pieces('[1, 2]', 5), staging)).rejects.toThrow(NOT_JSON);
		await expect(
			readImportStream(pieces('{"format": "wrenchlog-pack", "formatVersion": 1}', 5), staging)
		).rejects.toThrow(/This is a pack/);
		await expect(
			readImportStream(pieces('{"format": "wrenchlog-vehicle", "vehicle": {}}', 5), staging)
		).rejects.toThrow(ImportError);
	});

	it('leaves out a picture over the size limit without keeping it in memory', async () => {
		const big = Buffer.alloc(15 * 1024 * 1024 + 10, 1);
		big.set(png.subarray(0, 8));
		const exported = exportVehicle(vehicle(), 'dev', [{ id: 'i1', bytes: big }]);
		const { images, file } = await readImportStream(
			pieces(JSON.stringify(exported), 65536),
			staging
		);
		expect(images).toEqual([]);
		expect(file.blocks).toEqual([]);
		expect(await readdir(staging)).toEqual(['1.part']);
	});
});

describe('a file that is not a Wrenchlog file', () => {
	it('is named a zip only when it is one', async () => {
		await expect(readImportStream(pieces('Plain text, not JSON', 3), staging)).rejects.toThrow(
			NOT_JSON
		);
		await expect(readImportStream(pieces('PK\u0003\u0004rest', 1), staging)).rejects.toThrow(
			/zip file/
		);
		await expect(readImportStream(pieces('', 1), staging)).rejects.toThrow(NOT_JSON);
	});
});
