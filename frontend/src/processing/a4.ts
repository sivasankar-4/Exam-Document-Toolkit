import {
  clip, concatTransformationMatrix, endPath, PDFArray, PDFDocument, PDFName,
  PDFNumber, PDFObjectCopier, PDFPage, PDFPageLeaf, PDFRef, PDFStream, rectangle,
} from 'pdf-lib';
import { A4 } from './imagePage';
import { hasSignature, loadPdf, PDF_UNREADABLE_MESSAGE, signatureWarning } from './pdf';

export const A4_LIMITS = { inputBytes: 20_000_000, pages: 100, outputBytes: 40_000_000 } as const;
const tooLarge = 'Choose a PDF up to 20 MB.';
const tooLong = 'Choose a PDF with up to 100 pages for A4.';
const unsupported = 'Choose a flat PDF without forms, annotations or layers. Keep the original PDF.';
const invalidPage = 'A page has unsupported dimensions, rotation or contents. Try a different PDF.';
const invalidOutput = 'The A4 pages could not be verified. Keep the original PDF.';
const outputLimit = 'The export would exceed 40 MB. Try a smaller PDF.';
const name = PDFName.of;

export function a4Error(error: unknown): string | null {
  const known = [tooLarge, tooLong, unsupported, invalidPage, invalidOutput,
    outputLimit, signatureWarning, PDF_UNREADABLE_MESSAGE];
  return error instanceof Error && known.includes(error.message) ? error.message : null;
}

// Fit the visible area, including inherited boxes, to the paper. PDF /Rotate
// runs clockwise. Bake it into the matrix so readers see native A4 dimensions.
function layout(page: PDFPage) {
  const m = page.getMediaBox();
  const c = page.getCropBox();
  const x = Math.max(m.x, c.x);
  const y = Math.max(m.y, c.y);
  const right = Math.min(m.x + m.width, c.x + c.width);
  const top = Math.min(m.y + m.height, c.y + c.height);
  const w = right - x, h = top - y;
  const angle = (page.getRotation().angle % 360 + 360) % 360;
  const unit = page.node.lookupMaybe(name('UserUnit'), PDFNumber)?.asNumber() ?? 1;
  if (![x, y, right, top, w, h, angle, unit].every(Number.isFinite)
      || w <= 0 || h <= 0 || unit <= 0 || unit > 75_000 || angle % 90 !== 0) {
    throw new Error(invalidPage);
  }
  const [viewW, viewH] = angle % 180 === 0 ? [w, h] : [h, w];
  const size: [number, number] = viewW > viewH ? [A4[1], A4[0]] : [...A4];
  // A uniform UserUnit cancels in a fit-to-page ratio.
  const s = Math.min(size[0] / viewW, size[1] / viewH);
  const dx = (size[0] - viewW * s) / 2, dy = (size[1] - viewH * s) / 2;
  const matrix: [number, number, number, number, number, number] =
    angle === 90 ? [0, -s, s, 0, dx - s * y, dy + s * right] :
    angle === 180 ? [-s, 0, 0, -s, dx + s * right, dy + s * top] :
    angle === 270 ? [0, s, -s, 0, dx + s * top, dy - s * x] :
    [s, 0, 0, s, dx - s * x, dy - s * y];
  if (!matrix.every(Number.isFinite) || s <= 0) throw new Error(invalidPage);
  return { size, matrix, x, y, w, h };
}

function inspectPage(page: PDFPage) {
  if (page.node.Annots()?.size() || page.node.has(name('AA'))) throw new Error(unsupported);
  const contents = page.node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray() :
    page.node.has(PDFName.Contents) ? [page.node.get(PDFName.Contents)] : [];
  const refs = streams.map(ref => {
    const stream = page.doc.context.lookup(ref);
    if (!(ref instanceof PDFRef) || !(stream instanceof PDFStream) || stream.dict.has(name('F'))) {
      throw new Error(invalidPage);
    }
    return ref;
  });
  return { ...layout(page), refs, page };
}

async function sourceForA4(file: File) {
  if (file.size > A4_LIMITS.inputBytes) throw new Error(tooLarge);
  const source = await loadPdf(file);
  if (hasSignature(source)) throw new Error(signatureWarning);
  if (source.getPageCount() > A4_LIMITS.pages) throw new Error(tooLong);
  if (source.catalog.has(name('AcroForm')) || source.catalog.has(name('OCProperties'))) {
    throw new Error(unsupported);
  }
  const pages = source.getPages().map(inspectPage);
  return { source, pages };
}

export async function inspectA4(file: File): Promise<number> {
  return (await sourceForA4(file)).pages.length;
}

export async function resizeToA4(file: File, onProgress: (done: number, total: number) => void): Promise<Uint8Array> {
  // Repeat checks inside the export worker, independent of prior selection.
  const { source, pages } = await sourceForA4(file);
  const result = await PDFDocument.create();
  const ctx = result.context;
  const copier = PDFObjectCopier.for(source.context, ctx);
  pages.forEach(({ page, size, matrix, x, y, w, h, refs }, i) => {
    const out = result.addPage(size);
    const resources = page.node.getInheritableAttribute(PDFName.Resources);
    const group = page.node.get(name('Group'));
    if (resources) out.node.set(PDFName.Resources, copier.copy(resources));
    if (group) out.node.set(name('Group'), copier.copy(group));

    // Clip before drawing so marks outside the source crop cannot appear
    // in new margins. Preserve compressed streams and shared fonts/images.
    // This is a visual clip, not redaction of underlying PDF objects.
    const prefix = ctx.contentStream([
      concatTransformationMatrix(...matrix), rectangle(x, y, w, h), clip(), endPath(),
    ]);
    const streams = ctx.obj([ctx.register(prefix)]);
    for (const ref of refs) streams.push(copier.copy(ref));
    out.node.set(PDFName.Contents, streams);
    onProgress(i + 1, pages.length);
  });

  const bytes = await result.save();
  if (bytes.byteLength > A4_LIMITS.outputBytes) throw new Error(outputLimit);
  const check = await PDFDocument.load(bytes, { updateMetadata: false });
  const leaves = check.context.enumerateIndirectObjects().filter(([, obj]) => obj instanceof PDFPageLeaf);
  if (leaves.length !== pages.length || check.getPageCount() !== pages.length) throw new Error(invalidOutput);
  check.getPages().forEach((page, i) => {
    const { size, refs } = pages[i];
    if (page.getWidth() !== size[0] || page.getHeight() !== size[1] || page.getRotation().angle !== 0
        || inspectPage(page).refs.length !== refs.length + 1) throw new Error(invalidOutput);
  });
  return bytes;
}
