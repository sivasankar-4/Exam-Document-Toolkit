import { PDFDocument, degrees } from 'pdf-lib';

/**
 * Client-side PDF operations (blueprint §3G), all with pdf-lib on the
 * user's device. See docs/TRADEOFFS.md (T1): pdf-lib cannot truly recompress
 * arbitrary PDFs — compression here is a best-effort page re-encode.
 */

export interface PdfInfo {
  pageCount: number;
  sizeBytes: number;
  title: string | null;
}

export async function inspectPdf(file: Blob): Promise<PdfInfo> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  return {
    pageCount: doc.getPageCount(),
    sizeBytes: bytes.length,
    title: doc.getTitle() ?? null,
  };
}

/** Combine images (JPEG/PNG) into one A4 PDF, one image per page, fitted with margins. */
export async function imagesToPdf(images: Blob[], marginPt = 36): Promise<Blob> {
  const doc = await PDFDocument.create();
  const A4: [number, number] = [595.28, 841.89];
  for (const blob of images) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
    const image = isPng ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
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
  const merged = await PDFDocument.create();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const pages = await merged.copyPages(src, src.getPageIndices());
    pages.forEach((p) => merged.addPage(p));
  }
  const out = await merged.save();
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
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
  const bytes = new Uint8Array(await file.arrayBuffer());
  const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const out = await PDFDocument.create();
  const pages = await out.copyPages(src, pageIndices);
  pages.forEach((p) => out.addPage(p));
  const saved = await out.save();
  return new Blob([saved.buffer as ArrayBuffer], { type: 'application/pdf' });
}

/** Rotate all pages (or the given 0-based pages) by 90/180/270 degrees. */
export async function rotatePages(file: Blob, angleDeg: 90 | 180 | 270, pageIndices?: number[]): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  const targets = pageIndices ?? doc.getPageIndices();
  for (const idx of targets) {
    const page = doc.getPage(idx);
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + angleDeg) % 360));
  }
  const out = await doc.save();
  return new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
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
  const bytes = new Uint8Array(await file.arrayBuffer());
  const src = await PDFDocument.load(bytes, { ignoreEncryption: false });
  // Re-saving with object streams strips unused objects and can shrink some files.
  const out = await src.save({ useObjectStreams: true });
  const blob = new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' });
  const savedPct = bytes.length > 0 ? Math.max(0, Math.round((1 - blob.size / bytes.length) * 100)) : 0;
  return {
    blob,
    note:
      savedPct > 0
        ? `Re-saved with object streams: ${savedPct}% smaller. Deep compression of scanned pages needs a rasterising engine — see the note in the tool.`
        : 'Re-saving did not shrink this PDF. Deep compression of scanned pages needs a rasterising engine, which this browser tool does not include (see docs/TRADEOFFS.md). The original file is unchanged.',
  };
}
