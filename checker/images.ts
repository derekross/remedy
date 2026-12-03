import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { MAX_IMAGE_PIXELS, MAX_PHOTO_BYTES, MIN_IMAGE_SIDE, REQUIRED_PHOTO_SLOTS, type CheckRequest, type EvidenceHash, type PhotoSlot } from '../src/lib/remedy/assessment.ts';

export class RequestError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export interface ValidatedPhoto extends EvidenceHash { dataUrl: string }

export async function validatePhotos(photos: CheckRequest['photos']): Promise<ValidatedPhoto[]> {
  const slots = photos.map((p) => p.slot);
  if (new Set(slots).size !== slots.length || REQUIRED_PHOTO_SLOTS.some((s) => !slots.includes(s))) {
    throw new RequestError('Provide one front, back, seal and expiry photo, plus optional contents.');
  }
  const result: ValidatedPhoto[] = [];
  const pixelHashes = new Set<string>();
  // Sequential decoding bounds peak memory; user data URLs are never fetched as remote URLs.
  for (const photo of photos) {
    const match = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(photo.dataUrl);
    if (!match || match[2].length % 4 !== 0) throw new RequestError(`${photo.slot}: use a JPEG, PNG or WebP photo.`);
    const bytes = Buffer.from(match[2], 'base64');
    if (bytes.length > MAX_PHOTO_BYTES) throw new RequestError(`${photo.slot}: photo exceeds 5 MB.`, 413);
    if (bytes.toString('base64') !== match[2]) throw new RequestError(`${photo.slot}: invalid image encoding.`);
    try {
      const decoded = sharp(bytes, { limitInputPixels: MAX_IMAGE_PIXELS, failOn: 'warning' });
      const meta = await decoded.metadata();
      if (meta.format !== match[1] || (meta.pages ?? 1) !== 1 || !meta.width || !meta.height) {
        throw new RequestError(`${photo.slot}: use a single, uncorrupted photo with a matching file type.`);
      }
      if (Math.min(meta.width, meta.height) < MIN_IMAGE_SIDE) {
        throw new RequestError(`${photo.slot}: retake at a higher resolution (at least ${MIN_IMAGE_SIDE} pixels per side).`);
      }
      // Requirement: strip metadata server-side too; preserve small label text at high JPEG quality.
      const clean = await decoded.rotate().flatten({ background: '#ffffff' })
        .resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 94 }).toBuffer();
      const pixelHash = createHash('sha256').update(clean).digest('hex');
      if (pixelHashes.has(pixelHash)) throw new RequestError('Use a different view for each photo; duplicate images cannot show all evidence.');
      pixelHashes.add(pixelHash);
      result.push({ slot: photo.slot as PhotoSlot, sha256: createHash('sha256').update(bytes).digest('hex'), dataUrl: `data:image/jpeg;base64,${clean.toString('base64')}` });
    } catch (error) {
      if (error instanceof RequestError) throw error;
      throw new RequestError(`${photo.slot}: photo is corrupt, unsupported or exceeds the pixel limit. Retake it.`);
    }
  }
  return result;
}
