import {
  CorruptPageTreeError,
  EncryptedPDFError,
  MissingCatalogError,
  MissingKeywordError,
  MissingPDFHeaderError,
  NextByteAssertionError,
  NumberParsingError,
  PDFDocument,
  PDFInvalidObjectParsingError,
  PDFObjectParsingError,
  PDFParsingError,
  PDFStreamParsingError,
  ReparseError,
  StalledParserError,
  UnbalancedParenthesisError,
  UnexpectedObjectTypeError,
  UnrecognizedStreamTypeError,
  UnsupportedEncodingError,
  degrees,
} from 'pdf-lib';

/**
 * Client-side PDF operations (blueprint §3G), all with pdf-lib on the
 * user's device. See docs/TRADEOFFS.md (T1): pdf-lib cannot truly recompress
 * arbitrary PDFs — compression here is a best-effort page re-encode.
 */

export const PDF_UNREADABLE_MESSAGE =
  'This PDF could not be opened. It may be damaged, empty, password-protected, or not a real PDF. Choose the original PDF file and try again.';

async function loadPdf(file: Blob): Promise<PDFDocument> {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length === 0) throw new Error(PDF_UNREADABLE_MESSAGE);
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
    // pdf-lib parses lazily: corrupt files can load, then throw raw errors
    // on first page access. Force that check here so callers only ever see
    // the friendly message.
    if (doc.getPageCount() < 1) throw new Error(PDF_UNREADABLE_MESSAGE);
    return doc;
  } catch (err) {
    if (err instanceof Error && err.message === PDF_UNREADABLE_MESSAGE) throw err;
    if (isUnreadablePdfError(err)) throw new Error(PDF_UNREADABLE_MESSAGE);
    throw err;
  }
}

/**
 * Deliberate classification: only known pdf-lib parsing/structural/
 * encryption errors are treated as unreadable input. pdf-lib does not
 * expose a single base class for these, and some malformed files surface
 * as plain Errors with recognisable messages (e.g. encryption), so both
 * instanceof and message patterns are checked. Anything else is an
 * unexpected/programming error and is rethrown unchanged.
 */
const UNREADABLE_PDF_ERRORS = [
  EncryptedPDFError, MissingCatalogError, CorruptPageTreeError,
  PDFParsingError, PDFObjectParsingError, PDFInvalidObjectParsingError,
  PDFStreamParsingError, MissingPDFHeaderError, NumberParsingError,
  NextByteAssertionError, UnbalancedParenthesisError, StalledParserError,
  MissingKeywordError, ReparseError, UnexpectedObjectTypeError,
  UnrecognizedStreamTypeError, UnsupportedEncodingError,
];
export function isUnreadablePdfError(err: unknown): boolean {
  if (UNREADABLE_PDF_ERRORS.some((cls) => err instanceof cls)) return true;
  if (err instanceof Error) {
    return /is encrypted|Failed to parse|Invalid PDF|Missing PDF header|Corrupt|Unexpected.*object|Cannot read properties of undefined \(reading '(Pages|Kids|Type|Count)'\)/i.test(err.message);
  }
  return false;
}

/**
 * pdf-lib can still throw after load (copyPages/save on structurally
 * malformed input). Only classified unreadable-input errors become the
 * friendly message; unexpected errors are rethrown unchanged so defects
 * are not disguised as invalid files.
 */
async function guardPdf<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof Error && err.message === PDF_UNREADABLE_MESSAGE) throw err;
    if (isUnreadablePdfError(err)) {
      console.error('Unreadable PDF input:', err);
      throw new Error(PDF_UNREADABLE_MESSAGE);
    }
    throw err;
  }
}

export interface PdfInfo {
  pageCount: number;
  sizeBytes: number;
  title: string | null;
}

export async function inspectPdf(file: Blob): Promise<PdfInfo> {
  return guardPdf(async () => {
  const doc = await loadPdf(file);
  return {
    pageCount: doc.getPageCount(),
    sizeBytes: file.size,
    title: doc.getTitle() ?? null,
  };
  });
}

/** True when the file opens as a readable PDF with at least one page. */
export async function isReadablePdf(file: Blob): Promise<boolean> {
  try {
    await loadPdf(file);
    return true;
  } catch (err) {
    if (err instanceof Error && err.message === PDF_UNREADABLE_MESSAGE) return false;
    throw err;
  }
}

/** True when the file is a JPEG/PNG image pdf-lib can embed. */
export async function isReadableImage(file: Blob): Promise<boolean> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPng = bytes.length >= 8
    && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isPng && !isJpeg) return false;
  try {
    const doc = await PDFDocument.create();
    if (isPng) await doc.embedPng(bytes); else await doc.embedJpg(bytes);
    return true;
  } catch {
    return false;
  }
}

/**
 * EXIF Orientation (tag 0x0112) from JPEG bytes, or 1 when absent/unreadable.
 * Phone cameras commonly store landscape pixels with Orientation 6 or 8;
 * the stored pixels must be rotated to appear upright.
 */
export function jpegExifOrientation(bytes: Uint8Array): number {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return 1;
  const u16be = (at: number) => (bytes[at] << 8) | bytes[at + 1];
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return 1;
    const marker = bytes[offset + 1];
    if (marker === 0xda || marker === 0xd9) return 1; // start of scan / end
    const segmentLength = u16be(offset + 2);
    if (segmentLength < 2 || offset + 2 + segmentLength > bytes.length) return 1;
    const data = offset + 4;
    if (marker === 0xe1 && segmentLength >= 8
      && bytes[data] === 0x45 && bytes[data + 1] === 0x78 // "Ex"
      && bytes[data + 2] === 0x69 && bytes[data + 3] === 0x66 // "if"
      && bytes[data + 4] === 0 && bytes[data + 5] === 0) {
      const tiff = data + 6;
      const littleEndian = bytes[tiff] === 0x49 && bytes[tiff + 1] === 0x49;
      const bigEndian = bytes[tiff] === 0x4d && bytes[tiff + 1] === 0x4d;
      if (!littleEndian && !bigEndian) return 1;
      const u16 = (at: number) => littleEndian
        ? bytes[at] | (bytes[at + 1] << 8)
        : (bytes[at] << 8) | bytes[at + 1];
      const u32 = (at: number) => littleEndian
        ? (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0
        : ((bytes[at] << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]) >>> 0;
      if (tiff + 8 > bytes.length || u16(tiff + 2) !== 42) return 1;
      const ifd = tiff + u32(tiff + 4);
      if (ifd + 2 > bytes.length) return 1;
      const entries = u16(ifd);
      for (let i = 0; i < entries; i++) {
        const entry = ifd + 2 + i * 12;
        if (entry + 12 > bytes.length) return 1;
        if (u16(entry) === 0x0112 && u16(entry + 2) === 3 && u32(entry + 4) >= 1) {
          const value = u16(entry + 8);
          return value >= 1 && value <= 8 ? value : 1;
        }
      }
      return 1;
    }
    offset += 2 + segmentLength;
  }
  return 1;
}

/**
 * Draw placement for an image of stored size w×h (already scaled to fit the
 * page at its displayed orientation), centred on the page and corrected for
 * EXIF orientation. drawImage rotates counter-clockwise around the (x, y)
 * anchor, so the anchor moves to the corner that keeps the displayed
 * bounding box centred. Orientations 2/4 are mirror flips (negative size);
 * 5/7 are the transposed mirrors (rotate + flip).
 */
function orientedPlacement(
  orientation: number, w: number, h: number, pageW: number, pageH: number,
): { x: number; y: number; width: number; height: number; rotate: ReturnType<typeof degrees> } {
  const cx = pageW / 2;
  const cy = pageH / 2;
  switch (orientation) {
    case 2: // mirror horizontal
      return { x: cx + w / 2, y: cy - h / 2, width: -w, height: h, rotate: degrees(0) };
    case 3: // rotate 180
      return { x: cx + w / 2, y: cy + h / 2, width: w, height: h, rotate: degrees(180) };
    case 4: // mirror vertical
      return { x: cx - w / 2, y: cy + h / 2, width: w, height: -h, rotate: degrees(0) };
    case 5: // transpose: rotate 90 CCW + mirror horizontal
      return { x: cx + h / 2, y: cy + w / 2, width: -w, height: h, rotate: degrees(90) };
    case 6: // rotate 90 clockwise to display
      return { x: cx - h / 2, y: cy + w / 2, width: w, height: h, rotate: degrees(-90) };
    case 7: // transverse: rotate 90 CW + mirror horizontal
      return { x: cx - h / 2, y: cy - w / 2, width: -w, height: h, rotate: degrees(-90) };
    case 8: // rotate 90 counter-clockwise to display
      return { x: cx + h / 2, y: cy - w / 2, width: w, height: h, rotate: degrees(90) };
    default:
      return { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rotate: degrees(0) };
  }
}

type NamedBlob = Blob & { name?: string };

/** Combine images (JPEG/PNG) into one A4 PDF, one image per page, fitted with margins. */
export async function imagesToPdf(images: NamedBlob[], marginPt = 36): Promise<Blob> {
  const doc = await PDFDocument.create();
  const A4: [number, number] = [595.28, 841.89];
  for (const blob of images) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
    let image;
    try {
      image = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    } catch {
      throw new Error(blob.name
        ? `"${blob.name}" could not be opened. Choose JPEG or PNG images that open normally and try again.`
        : 'One of the selected images could not be opened. Choose JPEG or PNG images that open normally and try again.');
    }
    const orientation = isPng ? 1 : jpegExifOrientation(bytes);
    const swapped = orientation >= 5;
    const displayW = swapped ? image.height : image.width;
    const displayH = swapped ? image.width : image.height;
    const page = doc.addPage(A4);
    const maxW = A4[0] - marginPt * 2;
    const maxH = A4[1] - marginPt * 2;
    const scale = Math.min(maxW / displayW, maxH / displayH);
    const w = image.width * scale;
    const h = image.height * scale;
    page.drawImage(image, orientedPlacement(orientation, w, h, A4[0], A4[1]));
  }
  const out = await doc.save();
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
}

/** Merge PDFs in the given order. A bad file is named in the error when known. */
export async function mergePdfs(files: NamedBlob[]): Promise<Blob> {
  return guardPdf(async () => {
  const merged = await PDFDocument.create();
  for (const file of files) {
    let src: PDFDocument;
    try {
      src = await loadPdf(file);
    } catch (err) {
      if (file.name && err instanceof Error && err.message === PDF_UNREADABLE_MESSAGE) {
        throw new Error(
          `"${file.name}" could not be opened. It may be damaged, empty, password-protected, or not a real PDF. Remove it and try again.`,
        );
      }
      throw err;
    }
    const pages = await merged.copyPages(src, src.getPageIndices());
    pages.forEach((p) => merged.addPage(p));
  }
  const out = await merged.save();
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
  });
}

/** Parse "1-3,5" style ranges into 0-based page indices. Throws on bad input. */
export function parsePageRange(range: string, pageCount: number): number[] {
  const result: number[] = [];
  const parts = range.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) throw new Error('Enter a page range such as 1-3 or 1,4,6.');
  for (const part of parts) {
    const m = part.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) throw new Error(`Invalid page range part: "${part}". Use forms like 2 or 1-3.`);
    const start = Number(m[1]);
    const end = m[2] ? Number(m[2]) : start;
    if (start < 1 || end < start || end > pageCount) {
      throw new Error(`Pages must be between 1 and ${pageCount}.`);
    }
    for (let p = start; p <= end; p++) result.push(p - 1);
  }
  return result;
}

/** Extract the given 0-based pages into a new PDF (also used for splitting). */
export async function extractPages(file: Blob, pageIndices: number[]): Promise<Blob> {
  return guardPdf(async () => {
  const src = await loadPdf(file);
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, pageIndices);
  pages.forEach((p) => out.addPage(p));
  const saved = await out.save();
  return new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
  });
}

/** Rotate all pages (or the given 0-based pages) by 90/180/270 degrees. */
export async function rotatePages(file: Blob, angleDeg: 90 | 180 | 270, pageIndices?: number[]): Promise<Blob> {
  return guardPdf(async () => {
  const doc = await loadPdf(file);
  const targets = pageIndices ?? doc.getPageIndices();
  for (const idx of targets) {
    const page = doc.getPage(idx);
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + angleDeg) % 360));
  }
  const out = await doc.save();
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
  });
}

/**
 * Best-effort compression. pdf-lib cannot recompress the content streams of
 * an arbitrary existing PDF (docs/TRADEOFFS.md T1), so this re-saves the
 * document with object streams, which strips unused objects and shrinks some
 * files. It honestly reports when no reduction was achieved. True scanned-page
 * compression would need a rasterising engine (e.g. a WASM build), which is a
 * separate, measured decision. Files are never padded to fake a size.
 */
export async function bestEffortCompress(file: Blob): Promise<{ blob: Blob; note: string }> {
  return guardPdf(async () => {
  const src = await loadPdf(file);
  // Re-saving with object streams strips unused objects and can shrink some files.
  const out = await src.save({ useObjectStreams: true });
  const blob = new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
  const savedPct = file.size > 0 ? Math.max(0, Math.round((1 - blob.size / file.size) * 100)) : 0;
  return {
    blob,
    note:
      savedPct > 0
        ? `Reduced the PDF by ${savedPct}%. Scanned pages cannot be made smaller with this tool; that would require turning them into images and rebuilding the PDF.`
        : 'This PDF did not get smaller. This tool cannot shrink scanned pages because it does not turn them into images and rebuild the PDF. The original file is unchanged.',
  };
  });
}
