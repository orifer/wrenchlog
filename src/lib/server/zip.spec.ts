import { describe, expect, it } from 'vitest';
import { collect, readZip } from './zip.testing';
import { zipStream, type ZipEntry } from './zip';

describe('zip', () => {
	it('writes entries that read back exactly, names in UTF-8', async () => {
		const big = new Uint8Array(300_000).map((_, i) => (i * 7) % 251);
		function* pieces() {
			yield 'héllo ';
			yield new Uint8Array();
			yield 'wörld';
		}
		const entries: ZipEntry[] = [
			{ name: 'README.txt', content: pieces },
			{
				name: 'vehicles/ñandú-bike.json',
				content: function* () {
					yield big;
				}
			},
			{ name: 'empty.txt', content: function* () {} }
		];
		const files = readZip(await collect(zipStream(entries, new Date(2027, 2, 14, 9, 30, 10))));
		expect([...files.keys()]).toEqual(['README.txt', 'vehicles/ñandú-bike.json', 'empty.txt']);
		expect(new TextDecoder().decode(files.get('README.txt'))).toBe('héllo wörld');
		expect(files.get('vehicles/ñandú-bike.json')).toEqual(big);
		expect(files.get('empty.txt')).toEqual(new Uint8Array());
	});

	it('fails the stream when an entry fails part-way', async () => {
		const entries: ZipEntry[] = [
			{
				name: 'broken',
				content: function* () {
					yield 'start';
					throw new Error('disk gone');
				}
			}
		];
		await expect(collect(zipStream(entries))).rejects.toThrow();
	});
});
