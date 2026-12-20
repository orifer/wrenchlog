import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
	AttachmentError,
	attachmentName,
	attachmentType,
	checkAttachmentHead,
	deleteAttachmentFiles,
	MAX_ATTACHMENTS,
	readUploads,
	storeUploads
} from './attachments';
import { attachmentPath } from './storage/paths';

// Made-up example files.
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 1, 2]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const PDF = new TextEncoder().encode('%PDF-1.7\nmade-up invoice\n%%EOF');
const HTML = new TextEncoder().encode('<html><script>alert(1)</script>');

describe('attachment checks', () => {
	it('tells photos and PDFs apart by their bytes', () => {
		expect(attachmentType(JPEG)).toBe('image/jpeg');
		expect(attachmentType(PNG)).toBe('image/png');
		expect(attachmentType(PDF)).toBe('application/pdf');
		expect(attachmentType(HTML)).toBeUndefined();
	});

	it('refuses empty, oversized and other files, naming them', () => {
		expect(() => checkAttachmentHead(PDF, 0, '“a.pdf”')).toThrow('“a.pdf” is empty');
		expect(() => checkAttachmentHead(PDF, 16 * 1024 * 1024)).toThrow(/too large/);
		expect(() => checkAttachmentHead(HTML, HTML.length, '“page.html”')).toThrow(AttachmentError);
	});

	it('keeps a clean name to show and download it under', () => {
		expect(attachmentName('C:\\fakepath\\Invoice 12.pdf', 'application/pdf')).toBe(
			'Invoice 12.pdf'
		);
		expect(attachmentName('../../etc/x.jpg', 'image/jpeg')).toBe('x.jpg');
		expect(attachmentName('a\u0000b\n.pdf', 'application/pdf')).toBe('ab.pdf');
		expect(attachmentName('   ', 'application/pdf')).toBe('receipt.pdf');
		expect(attachmentName('', 'image/png')).toBe('photo');
	});
});

describe('uploads from the job card', () => {
	const form = (...files: [Uint8Array, string][]) => {
		const data = new FormData();
		for (const [bytes, name] of files)
			data.append('attachment', new File([new Uint8Array(bytes)], name));
		// An empty file field sends a nameless empty file: it's not an upload.
		data.append('attachment', new File([], ''));
		return data;
	};

	it('reads photos and PDFs, typed by their bytes', async () => {
		const { uploads, error } = await readUploads(form([PDF, 'invoice.pdf'], [JPEG, 'bill.png']));
		expect(error).toBeUndefined();
		expect(uploads.map((u) => [u.name, u.mediaType])).toEqual([
			['invoice.pdf', 'application/pdf'],
			['bill.png', 'image/jpeg']
		]);
	});

	it('names the file that is refused', async () => {
		const { uploads, error } = await readUploads(form([PDF, 'ok.pdf'], [HTML, 'page.html']));
		expect(uploads).toEqual([]);
		expect(error).toMatch(/“page\.html” isn't a photo or a PDF/);
	});

	it('refuses too many at once', async () => {
		const many = Array.from({ length: MAX_ATTACHMENTS + 1 }, (_, i): [Uint8Array, string] => [
			PDF,
			`${i}.pdf`
		]);
		expect((await readUploads(form(...many))).error).toMatch(/at most/);
	});
});

describe('stored attachments', () => {
	let dir: string;
	beforeEach(async () => {
		dir = await mkdtemp(join(tmpdir(), 'wl-attachments-'));
		process.env.DATA_DIR = dir;
	});
	afterEach(async () => {
		await rm(dir, { recursive: true, force: true });
		delete process.env.DATA_DIR;
	});

	it('writes each file in the attachments folder and deletes it again', async () => {
		const stored = await storeUploads('test-bike', [
			{ name: 'invoice.pdf', mediaType: 'application/pdf', bytes: PDF }
		]);
		expect(stored).toMatchObject([
			{ name: 'invoice.pdf', mediaType: 'application/pdf', bytes: PDF.length }
		]);
		const path = attachmentPath('test-bike', stored[0].id);
		expect(path).toBe(join(dir, 'vehicles', 'test-bike', 'attachments', stored[0].id));
		expect([...(await readFile(path))]).toEqual([...PDF]);
		await deleteAttachmentFiles(
			'test-bike',
			stored.map((a) => a.id)
		);
		expect(await readdir(join(dir, 'vehicles', 'test-bike', 'attachments'))).toEqual([]);
	});

	it('refuses ids that would leave the folder', () => {
		expect(() => attachmentPath('test-bike', '../vehicle.json')).toThrow(/Invalid/);
	});
});
