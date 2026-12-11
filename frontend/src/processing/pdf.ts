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

/** Combine images (JPEG/PNG) into one A4 PDF, one image per page, fitted with margins. */
export async function imagesToPdf(images: Blob[], marginPt = 36): Promise<Blob> {
  const doc = await PDFDocument.create();
  const A4: [number, number] = [595.28, 841.89];
  for (const blob of images) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
    let image;
    try {
      image = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    } catch {
      throw new Error('One of the selected images could not be opened. Choose JPEG or PNG images that open normally and try again.');
    }
    const page = doc.addPage(A4);
    const maxW = A4[0] - marginPt * 2;
    const maxH = A4[1] - marginPt * 2;
    const scale = Math.min(maxW / image.width, maxH / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    page.drawImage(image, { x: (A4[0] - w) / 2, y: (A4[1] - h) / 2, width: w, height: h });
  }
  const out = await doc.save();
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
}

/** Merge PDFs in the given order. */
export async function mergePdfs(files: Blob[]): Promise<Blob> {
  return guardPdf(async () => {
  const merged = await PDFDocument.create();
  for (const file of files) {
    const src = await loadPdf(file);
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
