/**
 * Wrenchlog files written and read piece by piece, so a vehicle with large
 * manuals never has to fit in memory. The file is the same JSON as
 * `exportVehicle` makes and `readImport` reads: older and newer installations
 * can still exchange files.
 */

import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, open, rm, type FileHandle } from 'node:fs/promises';
import { join } from 'node:path';
import type { VehicleFile } from '../schemas/vehicle';
import { MAX_ATTACHMENT_BYTES, MAX_DOCUMENT_BYTES, MAX_IMAGE_BYTES } from '../limits';
import { notAWrenchlogFile } from '../transfer-messages';
import { attachmentPath, dataDir, documentPath, imagePath } from './storage/paths';
import {
	attachFiles,
	EXPORT_FORMAT,
	EXPORT_VERSION,
	ImportError,
	NOT_JSON,
	readVehicle,
	type Import,
	type StagedFile
} from './transfer';

// ---- Export

/** Bytes read at a time: a multiple of 3, so each piece encodes to base64 on its own. */
const READ_BYTES = 3 * 128 * 1024;

export interface ExportSource {
	id: string;
	/** Where the file is stored. Missing files are left out, as `exportVehicle` does. */
	path: string;
}

/** Where the vehicle's pictures, manuals and receipts are stored, to send with it. */
export function exportSources(
	slug: string,
	file: VehicleFile,
	opts: { documents?: boolean } = {}
): { images: ExportSource[]; documents: ExportSource[]; attachments: ExportSource[] } {
	return {
		images: file.images.map((i) => ({ id: i.id, path: imagePath(slug, i.id) })),
		documents:
			opts.documents === false
				? []
				: file.documents.map((d) => ({ id: d.id, path: documentPath(slug, d.id) })),
		attachments: file.services.flatMap((s) =>
			s.attachments.map((a) => ({ id: a.id, path: attachmentPath(slug, a.id) }))
		)
	};
}

/** Text a stream sends, as bytes. */
const encoder = new TextEncoder();

/** The pieces of a Wrenchlog file, as `exportStream` sends them. */
export async function* exportPieces(
	file: VehicleFile,
	appVersion: string,
	images: ExportSource[],
	documents: ExportSource[],
	attachments: ExportSource[]
): AsyncGenerator<string | Uint8Array, void> {
	const head = {
		format: EXPORT_FORMAT,
		formatVersion: EXPORT_VERSION,
		exportedAt: new Date().toISOString(),
		appVersion
	};
	const opening = JSON.stringify(head, null, '\t').slice(0, -2);
	const vehicle = JSON.stringify(file, null, '\t').replaceAll('\n', '\n\t');
	yield `${opening},\n\t"vehicle": ${vehicle}`;
	for (const [name, list] of [
		['images', images],
		['documents', documents],
		['attachments', attachments]
	] as const) {
		yield `,\n\t${JSON.stringify(name)}: [`;
		let first = true;
		for (const source of list) {
			let handle: FileHandle;
			try {
				handle = await open(source.path, 'r');
			} catch {
				continue;
			}
			try {
				yield `${first ? '' : ','}\n\t\t{\n\t\t\t"id": ${JSON.stringify(source.id)},\n\t\t\t"data": "`;
				first = false;
				const buffer = Buffer.alloc(READ_BYTES);
				let carry = Buffer.alloc(0);
				for (;;) {
					const { bytesRead } = await handle.read(buffer, 0, READ_BYTES, null);
					if (bytesRead === 0) break;
					const bytes = Buffer.concat([carry, buffer.subarray(0, bytesRead)]);
					const whole = bytes.length - (bytes.length % 3);
					yield bytes.subarray(0, whole).toString('base64');
					carry = Buffer.from(bytes.subarray(whole));
				}
				yield `${carry.toString('base64')}"\n\t\t}`;
			} finally {
				await handle.close();
			}
		}
		yield first ? ']' : '\n\t]';
	}
	yield '\n}\n';
}

/**
 * A Wrenchlog file as a stream. A file that fails to read part-way makes the
 * stream fail, so the download stops visibly instead of ending short.
 */
export function exportStream(
	file: VehicleFile,
	appVersion: string,
	images: ExportSource[],
	documents: ExportSource[],
	attachments: ExportSource[] = []
): ReadableStream<Uint8Array> {
	const pieces = exportPieces(file, appVersion, images, documents, attachments);
	return new ReadableStream<Uint8Array>({
		async pull(controller) {
			try {
				const { value, done } = await pieces.next();
				if (done) controller.close();
				else controller.enqueue(typeof value === 'string' ? encoder.encode(value) : value);
			} catch (error) {
				console.error('Wrenchlog: an export stopped part-way:', error);
				controller.error(error);
			}
		},
		async cancel() {
			await pieces.return(undefined);
		}
	});
}

// ---- Import

/** The parts of the file kept as text and parsed at the end. Everything else is skipped. */
const KEPT = new Set(['format', 'formatVersion', 'exportedAt', 'appVersion', 'vehicle']);
/** More than this in the vehicle part isn't a real vehicle. */
const MAX_KEPT_CHARS = 64 * 1024 * 1024;
const LIMITS = {
	images: MAX_IMAGE_BYTES,
	documents: MAX_DOCUMENT_BYTES,
	attachments: MAX_ATTACHMENT_BYTES
} as const;
type FileList = keyof typeof LIMITS;

/** A picture or PDF being written to a temporary file as its base64 arrives. */
class Incoming {
	id: string | undefined;
	size = 0;
	head = Buffer.alloc(0);
	tooLarge = false;
	finished = false;
	private pending = '';
	private readonly hash = createHash('sha256');
	/** Decoded bytes waiting to be written. */
	queue: Buffer[] = [];
	handle: FileHandle | undefined;

	constructor(
		readonly path: string,
		readonly limit: number
	) {}

	add(base64: string) {
		if (this.tooLarge) return;
		this.pending += base64;
		const whole = this.pending.length - (this.pending.length % 4);
		if (whole >= 4) {
			this.take(Buffer.from(this.pending.slice(0, whole), 'base64'));
			this.pending = this.pending.slice(whole);
		}
	}

	finish() {
		if (this.pending) this.take(Buffer.from(this.pending, 'base64'));
		this.pending = '';
		this.finished = true;
	}

	private take(bytes: Buffer) {
		if (this.tooLarge || !bytes.length) return;
		this.size += bytes.length;
		if (this.size > this.limit) {
			this.tooLarge = true;
			this.queue = [];
			return;
		}
		if (this.head.length < 1024)
			this.head = Buffer.concat([this.head, bytes.subarray(0, 1024 - this.head.length)]);
		this.hash.update(bytes);
		this.queue.push(bytes);
	}

	staged(): StagedFile | undefined {
		if (!this.id || this.tooLarge || !this.finished) return undefined;
		return {
			id: this.id,
			size: this.size,
			head: this.head,
			sha256: this.hash.digest('hex'),
			path: this.path
		};
	}
}

type Role = 'root' | 'files' | 'file' | 'other';
interface Frame {
	kind: 'object' | 'array';
	role: Role;
	key: string | null;
	list?: FileList;
	entry?: Incoming;
}

type State =
	| 'value'
	| 'valueOrEnd'
	| 'key'
	| 'keyOrEnd'
	| 'colon'
	| 'afterValue'
	| 'string'
	| 'escape'
	| 'unicode'
	| 'literal'
	| 'done';

const SPECIAL = /["\\]/g;
const ESCAPES: Record<string, string> = {
	'"': '"',
	'\\': '\\',
	'/': '/',
	b: '\b',
	f: '\f',
	n: '\n',
	r: '\r',
	t: '\t'
};

/**
 * A JSON reader for Wrenchlog files that keeps only what it needs: the
 * vehicle and the other short values as text, and each file's base64
 * decoded straight to a temporary file. It checks the JSON as it goes.
 */
class ImportParser {
	private state: State = 'value';
	private stack: Frame[] = [];
	/** What the string being read is for. */
	private stringFor: 'key' | 'file' | 'skip' = 'skip';
	private key = '';
	private unicode = '';
	private literal = '';
	/** Text of the value being kept, and where it started in the current piece. */
	private keeping: {
		parts: string[];
		start: number;
		depth: number;
		chars: number;
		to: (text: string) => void;
	} | null = null;
	private fileCount = 0;
	readonly kept: Record<string, string> = {};
	readonly files: Record<FileList, Incoming[]> = { images: [], documents: [], attachments: [] };
	/** The files being written, for the writer to flush between pieces. */
	readonly active: Incoming[] = [];

	constructor(private readonly dir: string) {}

	private fail(): never {
		throw new ImportError(NOT_JSON);
	}

	private get top(): Frame | undefined {
		return this.stack[this.stack.length - 1];
	}

	write(text: string) {
		if (this.keeping) this.keeping.start = 0;
		let i = 0;
		while (i < text.length) i = this.step(text, i);
		if (this.keeping) {
			const piece = text.slice(this.keeping.start);
			this.keeping.parts.push(piece);
			this.keeping.chars += piece.length;
			if (this.keeping.chars > MAX_KEPT_CHARS)
				throw new ImportError('The vehicle in this file is too large to be a Wrenchlog vehicle.');
		}
	}

	end() {
		if (this.state !== 'done') this.fail();
	}

	/** Starts keeping the text of the value that begins at `i`. */
	private keep(i: number, to: (text: string) => void) {
		this.keeping = { parts: [], start: i, depth: this.stack.length, chars: 0, to };
	}

	/** A value ended just before `end` in `text`. */
	private valueEnded(text: string, end: number) {
		if (this.keeping && this.stack.length === this.keeping.depth) {
			const { parts, start, to } = this.keeping;
			parts.push(text.slice(start, end));
			this.keeping = null;
			to(parts.join(''));
		}
		this.state = this.stack.length ? 'afterValue' : 'done';
	}

	private startValue(text: string, i: number): number {
		const c = text[i];
		const parent = this.top;
		let role: Role = 'other';
		let list: FileList | undefined;
		if (!parent) {
			if (c !== '{') this.fail();
			role = 'root';
		} else if (parent.role === 'root' && !this.keeping) {
			const key = parent.key ?? '';
			if (Object.hasOwn(LIMITS, key) && c === '[') {
				role = 'files';
				list = key as FileList;
			} else if (KEPT.has(key)) {
				this.keep(i, (raw) => (this.kept[key] = raw));
			}
		} else if (parent.role === 'files' && c === '{') {
			role = 'file';
		} else if (parent.role === 'file' && !this.keeping && c === '"') {
			if (parent.key === 'id') {
				const entry = parent.entry!;
				this.keep(i, (raw) => {
					const id: unknown = JSON.parse(raw);
					if (typeof id === 'string' && id.length <= 200) entry.id = id;
				});
			} else if (parent.key === 'data' && !parent.entry!.handle && !parent.entry!.finished) {
				this.stringFor = 'file';
				this.active.push(parent.entry!);
				this.state = 'string';
				return i + 1;
			}
		}

		if (c === '{' || c === '[') {
			const frame: Frame = { kind: c === '{' ? 'object' : 'array', role, key: null, list };
			if (role === 'file') {
				const filesFrame = parent!;
				const entry = new Incoming(
					join(this.dir, `${++this.fileCount}.part`),
					LIMITS[filesFrame.list!]
				);
				this.files[filesFrame.list!].push(entry);
				frame.entry = entry;
			}
			this.stack.push(frame);
			this.state = c === '{' ? 'keyOrEnd' : 'valueOrEnd';
			return i + 1;
		}
		if (c === '"') {
			this.stringFor = 'skip';
			this.state = 'string';
			return i + 1;
		}
		if (/[-0-9tfn]/.test(c)) {
			this.literal = '';
			this.state = 'literal';
			return i;
		}
		return this.fail();
	}

	private endLiteral() {
		if (!/^(-?\d+(\.\d+)?([eE][-+]?\d+)?|true|false|null)$/.test(this.literal)) this.fail();
	}

	private close(text: string, i: number) {
		const frame = this.stack.pop();
		if (!frame || (text[i] === '}') !== (frame.kind === 'object')) this.fail();
		this.valueEnded(text, i + 1);
	}

	private step(text: string, i: number): number {
		const c = text[i];
		switch (this.state) {
			case 'string': {
				SPECIAL.lastIndex = i;
				const found = SPECIAL.exec(text);
				const at = found ? found.index : text.length;
				if (at > i) this.addToString(text.slice(i, at));
				if (!found) return text.length;
				if (text[at] === '\\') {
					this.state = 'escape';
					return at + 1;
				}
				return this.endString(text, at);
			}
			case 'escape': {
				if (c === 'u') {
					this.unicode = '';
					this.state = 'unicode';
				} else {
					if (!(c in ESCAPES)) this.fail();
					this.addToString(ESCAPES[c]);
					this.state = 'string';
				}
				return i + 1;
			}
			case 'unicode': {
				if (!/[0-9a-fA-F]/.test(c)) this.fail();
				this.unicode += c;
				if (this.unicode.length === 4) {
					this.addToString(String.fromCharCode(parseInt(this.unicode, 16)));
					this.state = 'string';
				}
				return i + 1;
			}
			case 'literal': {
				if (/[-+.0-9a-zA-Z]/.test(c)) {
					this.literal += c;
					return i + 1;
				}
				this.endLiteral();
				this.valueEnded(text, i);
				return i;
			}
			case 'done':
				if (!/\s/.test(c)) this.fail();
				return i + 1;
		}
		if (/\s/.test(c)) return i + 1;
		switch (this.state) {
			case 'value':
				return this.startValue(text, i);
			case 'valueOrEnd':
				if (c === ']') {
					this.close(text, i);
					return i + 1;
				}
				return this.startValue(text, i);
			case 'keyOrEnd':
				if (c === '}') {
					this.close(text, i);
					return i + 1;
				}
			// falls through
			case 'key':
				if (c !== '"') this.fail();
				this.key = '';
				this.stringFor = 'key';
				this.state = 'string';
				return i + 1;
			case 'colon':
				if (c !== ':') this.fail();
				this.state = 'value';
				return i + 1;
			case 'afterValue':
				if (c === ',') {
					this.state = this.top!.kind === 'object' ? 'key' : 'value';
					return i + 1;
				}
				if (c === '}' || c === ']') {
					this.close(text, i);
					return i + 1;
				}
				return this.fail();
		}
		return this.fail();
	}

	private addToString(part: string) {
		if (this.stringFor === 'key') {
			if (this.key.length + part.length > 1000) this.fail();
			this.key += part;
		} else if (this.stringFor === 'file') {
			this.top!.entry!.add(part);
		}
	}

	private endString(text: string, at: number): number {
		if (this.stringFor === 'key') {
			this.top!.key = this.key;
			this.state = 'colon';
			return at + 1;
		}
		if (this.stringFor === 'file') this.top!.entry!.finish();
		this.stringFor = 'skip';
		this.valueEnded(text, at + 1);
		return at + 1;
	}
}

/** Writes what the files decoded so far; closes the ones that are complete. */
async function flush(parser: ImportParser, dir: string) {
	for (const entry of [...parser.active]) {
		if (entry.queue.length && !entry.handle) {
			await mkdir(dir, { recursive: true });
			entry.handle = await open(entry.path, 'w');
		}
		const pieces = entry.queue;
		entry.queue = [];
		for (const piece of pieces) await entry.handle!.write(piece);
		if (entry.finished || entry.tooLarge) {
			await entry.handle?.close();
			parser.active.splice(parser.active.indexOf(entry), 1);
		}
	}
}

/** A folder in the data folder for one import's files, on the same disk as where they go. */
export async function importFolder(): Promise<string> {
	const parent = join(dataDir(), '.incoming');
	await mkdir(parent, { recursive: true });
	return mkdtemp(join(parent, 'import-'));
}

/** Removes what failed or interrupted imports left behind (at start-up). */
export async function clearImportFolders(): Promise<void> {
	await rm(join(dataDir(), '.incoming'), { recursive: true, force: true });
}

/**
 * Reads a Wrenchlog file from a stream: the vehicle is checked as `readImport`
 * checks it, and its pictures and PDFs are written to `dir` as they arrive.
 * The caller removes `dir` afterwards, whatever happens.
 */
export async function readImportStream(
	stream: ReadableStream<Uint8Array>,
	dir: string
): Promise<Import> {
	const parser = new ImportParser(dir);
	const decoder = new TextDecoder('utf-8');
	const reader = stream.getReader();
	// The first bytes are looked at before anything is parsed: a zip, say, gets its own message.
	let head: Uint8Array | null = new Uint8Array(0);
	const checkHead = (bytes: Uint8Array) => {
		const wrong = notAWrenchlogFile(bytes.subarray(0, 64));
		if (wrong) throw new ImportError(wrong);
	};
	try {
		for (;;) {
			const { value, done } = await reader.read();
			if (done) break;
			let chunk = value;
			if (head) {
				head = Buffer.concat([head, value]);
				if (head.length < 8) continue;
				checkHead(head);
				chunk = head;
				head = null;
			}
			parser.write(decoder.decode(chunk, { stream: true }));
			await flush(parser, dir);
		}
		if (head) {
			checkHead(head);
			parser.write(decoder.decode(head, { stream: true }));
		}
		parser.write(decoder.decode());
		parser.end();
		await flush(parser, dir);
	} catch (error) {
		await reader.cancel().catch(() => undefined);
		for (const entry of parser.active) await entry.handle?.close().catch(() => undefined);
		throw error;
	}

	const data: Record<string, unknown> = {};
	try {
		for (const [key, raw] of Object.entries(parser.kept)) data[key] = JSON.parse(raw);
	} catch {
		throw new ImportError(NOT_JSON);
	}
	const file = readVehicle(data);
	const staged = (list: Incoming[]) =>
		list.map((entry) => entry.staged()).filter((s): s is StagedFile => !!s);
	return attachFiles(
		file,
		staged(parser.files.images),
		staged(parser.files.documents),
		staged(parser.files.attachments)
	);
}
