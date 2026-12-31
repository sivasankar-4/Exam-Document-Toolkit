import { encodeToRange, loadImage } from './image';

export type WebpOutput = 'JPEG' | 'PNG';
export const webpLimits = 'Still WebP only. Up to 10 MB, 8 megapixels and 4096 px per side.';
export class WebpError extends Error {}
const invalid = 'Choose a valid WebP image. Renaming a file does not convert it.';
const animated = 'Animated WebP is not supported. Choose a still image.';

// Inspect the actual image bitstream as well as the optional WebP canvas header
// before decoding. A small RIFF file can otherwise expand to a huge bitmap.
export async function inspectWebp(file: Blob) {
  if (file.size > 10_000_000) throw new WebpError(webpLimits);
  const data = new DataView(await file.arrayBuffer());
  const tag = (i: number) => data.getUint32(i);
  const little = (i: number) => data.getUint32(i, true);
  const size24 = (i: number) => data.getUint16(i, true) + data.getUint8(i + 2) * 65536;
  if (data.byteLength < 20 || tag(0) !== 0x52494646 || tag(8) !== 0x57454250 ||
      little(4) !== data.byteLength - 8) throw new WebpError(invalid);

  let frame: { width: number; height: number } | undefined;
  let canvas: { width: number; height: number } | undefined;
  let pos = 12;
  while (pos + 8 <= data.byteLength) {
    const kind = tag(pos);
    const size = little(pos + 4);
    const offset = pos + 8;
    pos = offset + size + (size % 2);
    if (pos > data.byteLength) throw new WebpError(invalid);
    if (kind === 0x414e494d || kind === 0x414e4d46) throw new WebpError(animated); // ANIM, ANMF
    if (kind === 0x56503858) { // VP8X
      if (size !== 10 || offset !== 20) throw new WebpError(invalid);
      if (data.getUint8(offset) & 2) throw new WebpError(animated);
      canvas = { width: size24(offset + 4) + 1, height: size24(offset + 7) + 1 };
    } else if (kind === 0x5650384c) { // VP8L
      if (frame || size < 5 || data.getUint8(offset) !== 0x2f) throw new WebpError(invalid);
      const bits = little(offset + 1);
      frame = { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    } else if (kind === 0x56503820) { // VP8
      if (frame || size < 10 || size24(offset + 3) !== 0x2a019d) throw new WebpError(invalid);
      frame = {
        width: data.getUint16(offset + 6, true) & 0x3fff,
        height: data.getUint16(offset + 8, true) & 0x3fff,
      };
    }
  }
  if (pos !== data.byteLength || !frame?.width || !frame.height ||
      (canvas && (frame.width !== canvas.width || frame.height !== canvas.height))) throw new WebpError(invalid);
  if (Math.max(frame.width, frame.height) > 4096 || frame.width * frame.height > 8_000_000) {
    throw new WebpError(webpLimits);
  }
  return frame;
}

export async function convertWebp(file: Blob, format: WebpOutput, signal: AbortSignal) {
  signal.throwIfAborted();
  const frame = await inspectWebp(file);
  signal.throwIfAborted();
  const image = await loadImage(file);
  const canvas = document.createElement('canvas');
  try {
    signal.throwIfAborted();
    const { naturalWidth: width, naturalHeight: height } = image;
    // An EXIF quarter-turn swaps the axes. Reject browser downsampling.
    if (!(width === frame.width && height === frame.height) &&
        !(width === frame.height && height === frame.width)) throw new WebpError(invalid);
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new WebpError('Conversion is unavailable in this browser.');
    if (format === 'JPEG') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(image, 0, 0);
    const { blob } = await encodeToRange(canvas, format, null, null);
    signal.throwIfAborted();
    if (!blob.size || blob.type !== (format === 'JPEG' ? 'image/jpeg' : 'image/png')) {
      throw new WebpError('This browser could not create the requested format.');
    }
    return { blob, width, height };
  } finally {
    canvas.width = canvas.height = 0;
    image.removeAttribute('src');
  }
}
