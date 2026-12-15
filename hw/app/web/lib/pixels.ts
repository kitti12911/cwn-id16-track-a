// Pixel statistics read from the real uploaded file (problem 06 R3: W = pixels with R ≥ 230 and G ≥ 230 and B ≥ 230,
// P = all pixels). PNG: lib/rules/image.ts pngBrightCount (exact, own inflate). JPEG: lib/jpeg.ts, a decoder that
// gives the same RGB as libjpeg-turbo / Pillow (islow IDCT, fancy upsampling), so web W = Python W. Files it does not
// support (CMYK, odd sampling) fall back to jpeg-js (close, not exact); arithmetic-coded / 12-bit / lossless JPEGs
// (which G2 accepts) → null, and the adapter treats "cannot count" as INVALID.
//
// Kept out of lib/rules on purpose: mock-ai copies lib/rules and has no jpeg-js; only the web dispatcher imports this.

import jpeg from 'jpeg-js';
import { decodeJpegRgb } from './jpeg';
import { pngBrightCount, sniffImageType, type BrightCount } from './rules';

export type { BrightCount } from './rules';

export function brightCount(buf: Uint8Array, min: number): BrightCount | null {
  const type = sniffImageType(buf);
  if (type === 'png') return pngBrightCount(buf, min);
  if (type !== 'jpeg') return null;
  const rgb = decodeJpegRgb(buf);
  if (rgb) {
    const d = rgb.data;
    let bright = 0;
    for (let k = 0; k + 2 < d.length; k += 3) if (d[k] >= min && d[k + 1] >= min && d[k + 2] >= min) bright++;
    return { bright, total: rgb.width * rgb.height, width: rgb.width, height: rgb.height };
  }
  try {
    const img = jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, tolerantDecoding: false, maxMemoryUsageInMB: 1024 });
    const d = img.data;
    let bright = 0;
    for (let k = 0; k + 3 < d.length; k += 4) if (d[k] >= min && d[k + 1] >= min && d[k + 2] >= min) bright++;
    return { bright, total: img.width * img.height, width: img.width, height: img.height };
  } catch {
    return null;
  }
}
