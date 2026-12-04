import { sha256 } from '@noble/hashes/sha2.js';
import { hexToBytes } from '@noble/hashes/utils.js';

/**
 * A pubkey's identicon: a mirrored 5×5 pattern and a colour, both from
 * sha256(pubkey), so two accounts that look alike as text (npub1abc…wxyz)
 * still look different. Pure and local: no network, nothing to look up.
 */
export interface IdenticonSpec {
  /** 0–359. */
  hue: number;
  /** Foreground saturation and lightness (%). */
  saturation: number;
  lightness: number;
  /** 25 booleans, row by row; column c always equals column 4 - c. */
  cells: boolean[];
}

const GRID = 5;

export function identiconSpec(pubkey: string): IdenticonSpec {
  const hex = /^[0-9a-f]{64}$/i.test(pubkey) ? pubkey.toLowerCase() : '0'.repeat(64);
  const h = sha256(hexToBytes(hex));
  const hue = ((h[0] << 8) | h[1]) % 360;
  const saturation = 55 + (h[2] % 25); // 55–79
  const lightness = 38 + (h[3] % 12); // 38–49: dark enough for contrast on the light tile
  // 15 bits for the left 3 columns (the right 2 mirror them).
  const bits = (h[4] << 16) | (h[5] << 8) | h[6];
  const cells: boolean[] = [];
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const c = col < 3 ? col : GRID - 1 - col;
      cells.push(((bits >> (row * 3 + c)) & 1) === 1);
    }
  }
  // An almost empty pattern reads as "no picture": fill it in.
  if (cells.filter(Boolean).length < 5) for (let i = 0; i < cells.length; i++) cells[i] = !cells[i];
  return { hue, saturation, lightness, cells };
}
