import JSZip from 'jszip';
import { PDFDocument, PDFPageLeaf } from 'pdf-lib';
import { hasSignature, loadPdf, PDF_UNREADABLE_MESSAGE, signatureWarning } from './pdf';

export type PageExportJob =
  | { kind: 'organize'; file: File; indices: number[] }
  | { kind: 'splitZip'; file: File };

export const PAGE_EXPORT_LIMITS = {
  organize: 100, splitZip: 25, inputBytes: 20_000_000, outputBytes: 40_000_000,
} as const;

const limits = PAGE_EXPORT_LIMITS;
export const workerUnavailable = 'The PDF export worker could not start. Reconnect and try again in a supported browser. Your file stays on this device.';
export const workerStopped = 'PDF processing stopped before export finished. Try a smaller PDF.';
const tooLarge = 'Choose a PDF up to 20 MB.';
const pageLimit = {
  organize: 'Choose a PDF with up to 100 pages to organize.',
  splitZip: 'Choose a PDF with 2 to 25 pages to split.',
};
const badOrder = 'Keep at least one page. Each page can appear only once.';
const outputLimit = 'The export would exceed 40 MB. Try a smaller PDF.';
const unverifiable = 'The exported pages could not be verified. Keep the original PDF.';

// Errors cross the worker boundary as plain strings. Only expose known messages.
export function pageExportError(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  const known = [workerUnavailable, workerStopped, tooLarge, ...Object.values(pageLimit),
    badOrder, outputLimit, unverifiable, signatureWarning, PDF_UNREADABLE_MESSAGE];
  return known.includes(error.message) ? error.message : null;
}

async function sourceForExport(file: Blob, kind: PageExportJob['kind']) {
  if (file.size > limits.inputBytes) throw new Error(tooLarge);
  const source = await loadPdf(file);
  if (hasSignature(source)) throw new Error(signatureWarning);
  const count = source.getPageCount();
  if (count > limits[kind] || (kind === 'splitZip' && count < 2)) throw new Error(pageLimit[kind]);
  return source;
}

export async function inspectForExport(file: Blob, kind: PageExportJob['kind']) {
  return (await sourceForExport(file, kind)).getPageCount();
}

async function copyChecked(source: PDFDocument, indices: number[], remaining: number) {
  const target = await PDFDocument.create();
  for (const page of await target.copyPages(source, indices)) target.addPage(page);
  const bytes = await target.save();
  if (bytes.byteLength > remaining) throw new Error(outputLimit);

  const reopened = await PDFDocument.load(bytes, { updateMetadata: false });
  // Cross-page links can pull a removed page into the output as a hidden object.
  const leaves = reopened.context.enumerateIndirectObjects().filter(([, obj]) => obj instanceof PDFPageLeaf);
  if (leaves.length !== indices.length || reopened.getPageCount() !== indices.length) throw new Error(unverifiable);
  indices.forEach((index, position) => {
    const from = source.getPage(index);
    const to = reopened.getPage(position);
    if (from.getWidth() !== to.getWidth() || from.getHeight() !== to.getHeight() ||
      from.getRotation().angle !== to.getRotation().angle) throw new Error(unverifiable);
  });
  return bytes;
}

export async function exportPages(job: PageExportJob, progress: (text: string) => void) {
  progress('Checking the original PDF.');
  // Repeat the checks in the worker. Never trust a prior UI inspection.
  const source = await sourceForExport(job.file, job.kind);
  const pages = source.getPageCount();
  if (job.kind === 'organize') {
    const { indices } = job;
    if (!indices.length || indices.length > pages || new Set(indices).size !== indices.length ||
      indices.some(index => !Number.isInteger(index) || index < 0 || index >= pages)) throw new Error(badOrder);
    progress('Copying and checking the selected pages.');
    const bytes = await copyChecked(source, indices, limits.outputBytes);
    return { blob: new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }), pages: indices.length };
  }

  // A shared font or scan can be copied into every part. Limit the cumulative
  // uncompressed bytes, producing and checking one page at a time.
  const zip = new JSZip();
  let used = 0;
  for (let index = 0; index < pages; index++) {
    progress(`Creating PDF ${index + 1} of ${pages}.`);
    const bytes = await copyChecked(source, [index], limits.outputBytes - used);
    used += bytes.byteLength;
    zip.file(`page-${String(index + 1).padStart(2, '0')}.pdf`, bytes);
  }
  progress('Creating the ZIP file.');
  const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
  if (blob.size > limits.outputBytes) throw new Error(outputLimit);
  return { blob, pages };
}
