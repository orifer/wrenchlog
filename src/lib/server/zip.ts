/**
 * A zip file written as it's sent, without holding any entry in memory.
 * Entries are stored as they are (no compression: the large ones are PDFs
 * and pictures, already compressed), each followed by its checksum and size
 * once they're known. Tools that read the zip's directory open it (Windows,
 * macOS, 7-Zip, unzip); a reader that goes strictly front to back may not.
 * Zip64 isn't written: an archive over 4 GB stops with an error.
 */

import { crc32 } from 'node:zlib';

export interface ZipEntry {
	/** Path inside the zip, with forward slashes. */
	name: string;
	content: () => AsyncIterable<string | Uint8Array> | Iterable<string | Uint8Array>;
}

const LIMIT = 0xffff_ffff;
/** Sizes come after the data (bit 3); names are UTF-8 (bit 11). */
const FLAGS = 0x0808;
const encoder = new TextEncoder();

/** Date and time in the zip's (MS-DOS) form, local time as unzip tools show it. */
function dosTime(at: Date): { time: number; date: number } {
	return {
		time: (at.getHours() << 11) | (at.getMinutes() << 5) | Math.floor(at.getSeconds() / 2),
		date:
			((Math.max(at.getFullYear(), 1980) - 1980) << 9) | ((at.getMonth() + 1) << 5) | at.getDate()
	};
}

class Fields {
	private readonly bytes: Uint8Array;
	private readonly view: DataView;
	private at = 0;
	constructor(size: number) {
		this.bytes = new Uint8Array(size);
		this.view = new DataView(this.bytes.buffer);
	}
	u16(value: number) {
		this.view.setUint16(this.at, value, true);
		this.at += 2;
		return this;
	}
	u32(value: number) {
		this.view.setUint32(this.at, value, true);
		this.at += 4;
		return this;
	}
	raw(value: Uint8Array) {
		this.bytes.set(value, this.at);
		this.at += value.length;
		return this;
	}
	done(): Uint8Array {
		return this.bytes;
	}
}

function tooLarge(): never {
	throw new Error('Wrenchlog: the zip would be over 4 GB, which this export cannot write');
}

export async function* zipPieces(
	entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>,
	now = new Date()
): AsyncGenerator<Uint8Array, void> {
	const { time, date } = dosTime(now);
	const written: { name: Uint8Array; crc: number; size: number; offset: number }[] = [];
	let offset = 0;

	for await (const entry of entries) {
		const name = encoder.encode(entry.name);
		const header = new Fields(30 + name.length)
			.u32(0x04034b50)
			.u16(20)
			.u16(FLAGS)
			.u16(0)
			.u16(time)
			.u16(date)
			.u32(0)
			.u32(0)
			.u32(0)
			.u16(name.length)
			.u16(0)
			.raw(name)
			.done();
		const start = offset;
		yield header;
		offset += header.length;

		let crc = 0;
		let size = 0;
		for await (const piece of entry.content()) {
			const bytes = typeof piece === 'string' ? encoder.encode(piece) : piece;
			if (!bytes.length) continue;
			crc = crc32(bytes, crc);
			size += bytes.length;
			if (size > LIMIT) tooLarge();
			yield bytes;
		}
		offset += size;
		const descriptor = new Fields(16).u32(0x08074b50).u32(crc).u32(size).u32(size).done();
		yield descriptor;
		offset += descriptor.length;
		if (offset > LIMIT) tooLarge();
		written.push({ name, crc, size, offset: start });
	}

	const directoryStart = offset;
	for (const e of written) {
		const record = new Fields(46 + e.name.length)
			.u32(0x02014b50)
			.u16(20)
			.u16(20)
			.u16(FLAGS)
			.u16(0)
			.u16(time)
			.u16(date)
			.u32(e.crc)
			.u32(e.size)
			.u32(e.size)
			.u16(e.name.length)
			.u16(0)
			.u16(0)
			.u16(0)
			.u16(0)
			.u32(0)
			.u32(e.offset)
			.raw(e.name)
			.done();
		yield record;
		offset += record.length;
	}
	if (offset > LIMIT || written.length > 0xffff) tooLarge();
	yield new Fields(22)
		.u32(0x06054b50)
		.u16(0)
		.u16(0)
		.u16(written.length)
		.u16(written.length)
		.u32(offset - directoryStart)
		.u32(directoryStart)
		.u16(0)
		.done();
}

/** The zip as a stream. A failure part-way makes the stream fail, so the download stops visibly. */
export function zipStream(
	entries: AsyncIterable<ZipEntry> | Iterable<ZipEntry>,
	now = new Date()
): ReadableStream<Uint8Array> {
	const pieces = zipPieces(entries, now);
	return new ReadableStream<Uint8Array>({
		async pull(controller) {
			try {
				const { value, done } = await pieces.next();
				if (done) controller.close();
				else controller.enqueue(value);
			} catch (error) {
				console.error('Wrenchlog: a download stopped part-way:', error);
				controller.error(error);
			}
		},
		async cancel() {
			await pieces.return(undefined);
		}
	});
}
