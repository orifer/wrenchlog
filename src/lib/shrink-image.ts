/**
 * Makes a photo smaller in the browser before it's uploaded: at most 2000 px
 * on its longest side, as JPEG. Re-encoding also drops the photo's metadata,
 * such as where it was taken. Small PNGs (diagrams, screenshots) are kept as
 * they are, so lines stay sharp.
 */

const MAX_SIDE = 2000;
const QUALITY = 0.85;
const KEEP_PNG_BELOW = 1.5 * 1024 * 1024;

export async function shrinkImage(file: File): Promise<File> {
	if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
	let bitmap: ImageBitmap;
	try {
		bitmap = await createImageBitmap(file);
	} catch {
		return file; // The server checks it anyway.
	}
	const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
	if (file.type === 'image/png' && scale === 1 && file.size < KEEP_PNG_BELOW) {
		bitmap.close();
		return file;
	}
	const canvas = document.createElement('canvas');
	canvas.width = Math.round(bitmap.width * scale);
	canvas.height = Math.round(bitmap.height * scale);
	const context = canvas.getContext('2d');
	if (!context) return file;
	// JPEG has no transparency: transparent parts become white, not black.
	context.fillStyle = '#fff';
	context.fillRect(0, 0, canvas.width, canvas.height);
	context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close();
	const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', QUALITY));
	if (!blob) return file;
	const name = file.name.replace(/\.[^.]+$/, '') + '.jpg';
	return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified });
}
