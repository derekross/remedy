import { MAX_IMAGE_PIXELS, MAX_PHOTO_BYTES, MIN_IMAGE_SIDE } from './assessment';

/** Re-encode before any network call to remove EXIF/GPS; readable text is prioritized over tiny uploads. */
export interface PreparedPhoto {
  blob: Blob;
  dataUrl: string;
  sha256: string;
}

const MAX_SIDE = 2048;

export async function sha256(bytes: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP image. Convert HEIC photos to JPEG first.');
  if (!file.size || file.size > 20 * 1024 * 1024) throw new Error('Choose a photo smaller than 20 MB.');
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  if (bitmap.width * bitmap.height > MAX_IMAGE_PIXELS || Math.min(bitmap.width, bitmap.height) < MIN_IMAGE_SIDE) {
    bitmap.close();
    throw new Error(`Use a photo with at least ${MIN_IMAGE_SIDE} pixels per side and at most 32 megapixels.`);
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) { bitmap.close(); throw new Error('Canvas not supported'); }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode photo'))), 'image/jpeg', 0.94),
  );
  if (blob.size > MAX_PHOTO_BYTES) throw new Error('The prepared photo is too large. Retake a closer view of the package.');
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return { blob, dataUrl, sha256: await sha256(await blob.arrayBuffer()) };
}
