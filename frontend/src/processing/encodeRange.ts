/**
 * Byte-range encoding algorithm, shared by the main-thread encoder
 * (HTMLCanvasElement.toBlob) and the Web Worker encoder
 * (OffscreenCanvas.convertToBlob). The algorithm is parameterised over a
 * single "encode once" callback so both paths run the *same* JPEG
 * quality binary search and produce the same notes — only the canvas
 * technology behind the callback differs.
 */

export interface EncodeResult {
  blob: Blob;
  quality: number | null;
  withinRange: boolean;
  note: string;
}

/** Encode the current canvas contents once. `quality` is only meaningful for JPEG. */
export type EncodeOnce = (type: string, quality?: number) => Promise<Blob>;

/**
 * Encode as JPEG, searching quality so the result lands inside
 * [minBytes, maxBytes] when possible. PNG is encoded once (lossless).
 * Files are never padded to fake a minimum size.
 */
export async function encodeToRangeWith(
  encodeOnce: EncodeOnce,
  format: 'JPEG' | 'PNG',
  minBytes: number | null,
  maxBytes: number | null,
): Promise<EncodeResult> {
  if (format === 'PNG') {
    const blob = await encodeOnce('image/png');
    const within = (minBytes == null || blob.size >= minBytes) && (maxBytes == null || blob.size <= maxBytes);
    return {
      blob,
      quality: null,
      withinRange: within,
      note: within
        ? 'PNG encoded losslessly within the required size range.'
        : 'PNG is lossless, so its size cannot be tuned. Resize the image or use JPEG if the specification allows it.',
    };
  }

  // JPEG: binary search the highest quality that fits maxBytes.
  let lo = 0.05;
  let hi = 0.98;
  let best: Blob | null = null;
  let bestQuality = hi;
  if (maxBytes != null) {
    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      const blob = await encodeOnce('image/jpeg', mid);
      if (blob.size <= maxBytes) {
        best = blob;
        bestQuality = mid;
        lo = mid;
      } else {
        hi = mid;
      }
    }
    if (!best) {
      best = await encodeOnce('image/jpeg', 0.05);
      bestQuality = 0.05;
    }
  } else {
    bestQuality = 0.92;
    best = await encodeOnce('image/jpeg', bestQuality);
  }

  const withinMin = minBytes == null || best.size >= minBytes;
  const withinMax = maxBytes == null || best.size <= maxBytes;
  let note = 'Encoded within the required size range.';
  if (!withinMax) {
    note = 'Even the lowest JPEG quality exceeds the maximum size. Reduce the pixel dimensions if the specification allows a range.';
  } else if (!withinMin) {
    note = 'The file is below the minimum size. Files are never padded with junk data; increase dimensions or quality if the specification allows.';
  }
  return { blob: best, quality: bestQuality, withinRange: withinMin && withinMax, note };
}
