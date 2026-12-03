/**
 * Burn the poster's short npub into a package photo before it is published, so a
 * photo lifted from one listing and reused in another is obvious. Runs after the
 * AI check (the checker reads the clean photo). The npub is already public on
 * the listing; nothing private is added.
 */
export async function watermarkPhoto(blob: Blob, label: string): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();

  const w = canvas.width;
  const h = canvas.height;
  const size = Math.max(14, Math.round(Math.min(w, h) / 22));
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate((-28 * Math.PI) / 180);
  ctx.font = `600 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(1, size / 10);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  const text = `${label}    ·    ${label}`;
  const span = Math.hypot(w, h);
  for (let y = -span / 2; y <= span / 2; y += size * 4.2) {
    ctx.strokeText(text, 0, y);
    ctx.fillText(text, 0, y);
  }
  ctx.restore();

  // Small "REMEDY" tag in the corner, like the mock's "Watermarked" label.
  const tag = 'REMEDY';
  const tagSize = Math.max(11, Math.round(size * 0.6));
  ctx.font = `700 ${tagSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const pad = tagSize * 0.5;
  const tw = ctx.measureText(tag).width + pad * 2;
  const th = tagSize + pad * 1.2;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(w - tw - pad, h - th - pad, tw, th);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, w - tw - pad + pad, h - th / 2 - pad);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode photo'))), 'image/jpeg', 0.9),
  );
}
