/**
 * Images used by notebook blocks: stored as assets/<id> in the vehicle's
 * folder, described in the vehicle file's `images` list.
 */

import { readFile, rm } from 'node:fs/promises';
import type { StoredImage } from '../schemas/notebook';
import type { VehicleFile } from '../schemas/vehicle';
import { writeFileAtomic } from './storage/files';
import { imagePath } from './storage/paths';
import { newId } from './vehicles';

import { MAX_IMAGE_BYTES } from '../limits';

/** Photos are made smaller on the phone first; this is for uploads without that. */
export { MAX_IMAGE_BYTES };

export class ImageError extends Error {}

/** The type from the file's first bytes; the name and the browser's claim aren't trusted. */
export function imageType(bytes: Uint8Array): StoredImage['mediaType'] | undefined {
	const at = (i: number, ...values: number[]) => values.every((v, j) => bytes[i + j] === v);
	if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
	if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
	if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
	return undefined;
}

/** Checks an image's bytes. Throws ImageError with a message for the person uploading. */
export function checkImage(bytes: Uint8Array): StoredImage['mediaType'] {
	return checkImageHead(bytes.subarray(0, 1024), bytes.length);
}

/** The same check from a file's first bytes and its size. */
export function checkImageHead(head: Uint8Array, size: number): StoredImage['mediaType'] {
	if (size === 0) throw new ImageError('Choose a photo or picture');
	if (size > MAX_IMAGE_BYTES) throw new ImageError('That picture is too large (15 MB at most)');
	const type = imageType(head);
	if (!type) throw new ImageError('Use a JPEG, PNG or WebP picture');
	return type;
}

/** Stores an image file for a vehicle and returns its description, to add to the vehicle file. */
export async function saveImage(slug: string, bytes: Uint8Array): Promise<StoredImage> {
	const mediaType = checkImage(bytes);
	const image: StoredImage = {
		id: newId(),
		mediaType,
		bytes: bytes.length,
		createdAt: new Date().toISOString()
	};
	await writeFileAtomic(imagePath(slug, image.id), bytes);
	return image;
}

export async function readImage(slug: string, id: string): Promise<Buffer | undefined> {
	try {
		return await readFile(imagePath(slug, id));
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw error;
	}
}

export async function deleteImageFiles(slug: string, ids: string[]): Promise<void> {
	await Promise.all(ids.map((id) => rm(imagePath(slug, id), { force: true })));
}

/** Ids of images some block still shows. */
export function usedImageIds(file: VehicleFile): Set<string> {
	const used = new Set<string>();
	for (const block of file.blocks) {
		if (block.type === 'image') used.add(block.imageId);
		if (block.type === 'steps')
			for (const step of block.steps) step.imageIds.forEach((id) => used.add(id));
	}
	return used;
}

/**
 * Removes images no block shows any more from the vehicle file. Returns their
 * ids, so the files can be deleted once the vehicle file is saved.
 */
export function forgetUnusedImages(file: VehicleFile): string[] {
	const used = usedImageIds(file);
	const unused = file.images.filter((i) => !used.has(i.id)).map((i) => i.id);
	file.images = file.images.filter((i) => used.has(i.id));
	return unused;
}
