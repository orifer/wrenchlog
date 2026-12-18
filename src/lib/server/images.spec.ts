import { describe, expect, it } from 'vitest';
import { blockSchema } from '../schemas/notebook';
import { vehicleFileSchema, VEHICLE_SCHEMA_VERSION } from '../schemas/vehicle';
import { checkImage, forgetUnusedImages, imageType, ImageError } from './images';

// Smallest valid-looking headers; the content after them doesn't matter here.
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const WEBP = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);

describe('image checks', () => {
	it('tells the type from the bytes, not the name', () => {
		expect(imageType(PNG)).toBe('image/png');
		expect(imageType(JPEG)).toBe('image/jpeg');
		expect(imageType(WEBP)).toBe('image/webp');
		expect(imageType(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeUndefined();
	});

	it('refuses empty, unknown and oversized files', () => {
		expect(() => checkImage(new Uint8Array())).toThrow(ImageError);
		expect(() => checkImage(new TextEncoder().encode('GIF89a'))).toThrow(/JPEG, PNG or WebP/);
		const big = new Uint8Array(16 * 1024 * 1024);
		big.set(PNG);
		expect(() => checkImage(big)).toThrow(/too large/);
	});
});

describe('unused images', () => {
	it('forgets images no block shows, including step photos', () => {
		const T = '2027-01-01T00:00:00.000Z';
		const base = { sectionId: null, order: 0, createdAt: T, updatedAt: T };
		const file = vehicleFileSchema.parse({
			schemaVersion: VEHICLE_SCHEMA_VERSION,
			vehicle: { id: 'v', type: 'car', name: 'Test', createdAt: T, updatedAt: T },
			images: ['a', 'b', 'c'].map((id) => ({
				id,
				mediaType: 'image/png',
				bytes: 10,
				createdAt: T
			})),
			blocks: [
				blockSchema.parse({ ...base, id: 'x', type: 'image', imageId: 'a' }),
				blockSchema.parse({
					...base,
					id: 'y',
					type: 'steps',
					title: 'S',
					steps: [{ text: 'one', imageIds: ['b'] }]
				})
			]
		});
		expect(forgetUnusedImages(file)).toEqual(['c']);
		expect(file.images.map((i) => i.id)).toEqual(['a', 'b']);
	});
});
