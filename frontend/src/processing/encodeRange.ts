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

function formatLimitBytes(bytes: number): string {
  return `${bytes.toLocaleString('en-IN')} bytes`;
}

function configuredSizeLimit(minBytes: number | null, maxBytes: number | null): string | null {
  if (minBytes != null && maxBytes != null) {
    return `configured size range of ${formatLimitBytes(minBytes)}–${formatLimitBytes(maxBytes)}`;
  }
  if (minBytes != null) return `configured minimum of ${formatLimitBytes(minBytes)}`;
  if (maxBytes != null) return `configured maximum of ${formatLimitBytes(maxBytes)}`;
  return null;
}

function encodedNote(format: 'JPEG' | 'PNG', minBytes: number | null, maxBytes: number | null): string {
  const encoded = format === 'PNG' ? 'PNG encoded losslessly' : 'JPEG encoded successfully';
  const limit = configuredSizeLimit(minBytes, maxBytes);
  if (!limit) {
    return `${encoded}. No file-size limit was checked, so this does not confirm exam compliance.`;
  }
  if (minBytes != null && maxBytes != null) return `${encoded} within the ${limit}.`;
  if (minBytes != null) return `${encoded} at or above the ${limit}.`;
  return `${encoded} at or below the ${limit}.`;
}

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
    const limit = configuredSizeLimit(minBytes, maxBytes);
    return {
      blob,
      quality: null,
      withinRange: within,
      note: within
        ? encodedNote('PNG', minBytes, maxBytes)
        : `PNG is lossless, so its size cannot be tuned to meet the ${limit}. Resize the image or use JPEG if the specification allows it.`,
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
    // Minimum-only limit: if 0.92 lands below the minimum, one retry at
    // the highest quality before honestly reporting below-minimum.
    if (minBytes != null && best.size < minBytes) {
      const retry = await encodeOnce('image/jpeg', 0.98);
      if (retry.size > best.size) {
        best = retry;
        bestQuality = 0.98;
      }
    }
  }

  const withinMin = minBytes == null || best.size >= minBytes;
  const withinMax = maxBytes == null || best.size <= maxBytes;
  let note = encodedNote('JPEG', minBytes, maxBytes);
  if (!withinMax && maxBytes != null) {
    note = `Even the lowest JPEG quality exceeds the configured maximum of ${formatLimitBytes(maxBytes)}. Reduce the pixel dimensions if the specification allows a range.`;
  } else if (!withinMin && minBytes != null) {
    note = `The file is below the configured minimum of ${formatLimitBytes(minBytes)}. Files are never padded. JPEG quality is automatic. Try a clearer original or increase the pixel dimensions if your exam allows it.`;
  }
  return { blob: best, quality: bestQuality, withinRange: withinMin && withinMax, note };
}
