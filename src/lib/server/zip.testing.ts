/** Test helpers for zip files: not part of the app. */

import { crc32 } from 'node:zlib';
import { expect } from 'vitest';

/** Reads a stored (uncompressed) zip from its central directory, checking every checksum. */
export function readZip(zip: Uint8Array): Map<string, Uint8Array> {
	const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
	const end = zip.length - 22;
	expect(view.getUint32(end, true)).toBe(0x06054b50);
	const count = view.getUint16(end + 10, true);
	let at = view.getUint32(end + 16, true);
	const files = new Map<string, Uint8Array>();
	const decoder = new TextDecoder();
	for (let i = 0; i < count; i++) {
		expect(view.getUint32(at, true)).toBe(0x02014b50);
		const crc = view.getUint32(at + 16, true);
		const size = view.getUint32(at + 24, true);
		const nameLength = view.getUint16(at + 28, true);
		const offset = view.getUint32(at + 42, true);
		const name = decoder.decode(zip.subarray(at + 46, at + 46 + nameLength));
		expect(view.getUint32(offset, true)).toBe(0x04034b50);
		const start = offset + 30 + view.getUint16(offset + 26, true);
		const data = zip.subarray(start, start + size);
		expect(crc32(data)).toBe(crc);
		// The descriptor after the data repeats the checksum and size.
		expect(view.getUint32(start + size, true)).toBe(0x08074b50);
		expect(view.getUint32(start + size + 4, true)).toBe(crc);
		files.set(name, data);
		at += 46 + nameLength;
	}
	return files;
}

export async function collect(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
	return new Uint8Array(await new Response(stream).arrayBuffer());
}
