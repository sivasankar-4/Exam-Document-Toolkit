import { PDFDocument } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bestEffortCompress } from './pdf';

afterEach(() => {
  vi.restoreAllMocks();
});

async function createPdfBytes(): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.addPage([200, 200]);
  return document.save();
}

describe('bestEffortCompress wording', () => {
  it('explains the scanned-page limitation when a smaller copy is saved', async () => {
    const bytes = await createPdfBytes();
    const savedBytes = bytes.slice(0, Math.floor(bytes.length / 2));
    vi.spyOn(PDFDocument.prototype, 'save').mockResolvedValue(savedBytes);

    const result = await bestEffortCompress(
      new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
    );
    const savedPct = Math.round((1 - savedBytes.length / bytes.length) * 100);

    expect(result.note).toBe(
      `Reduced the PDF by ${savedPct}%. Scanned pages cannot be made smaller with this tool; that would require turning them into images and rebuilding the PDF.`,
    );
    expect(result.note).not.toMatch(/rasterising engine|object streams/i);
  });

  it('explains when saving again does not reduce the PDF size', async () => {
    const bytes = await createPdfBytes();
    vi.spyOn(PDFDocument.prototype, 'save').mockResolvedValue(new Uint8Array(bytes));

    const result = await bestEffortCompress(
      new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
    );

    expect(result.note).toBe(
      'This PDF did not get smaller. This tool cannot shrink scanned pages because it does not turn them into images and rebuild the PDF. The original file is unchanged.',
    );
    expect(result.note).not.toMatch(/rasterising engine|object streams/i);
  });
});

import {
  PDF_UNREADABLE_MESSAGE,
  extractPages,
  imagesToPdf,
  inspectPdf,
  mergePdfs,
  rotatePages,
} from './pdf';

async function makePdf(pages: number): Promise<Blob> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 400]);
  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
const corruptPdf = () => new Blob(['%PDF-1.4 garbage not a pdf'], { type: 'application/pdf' });

describe('corrupt PDF handling (Task 3)', () => {
  it.each([
    ['inspect', (f: Blob) => inspectPdf(f)],
    ['merge', async (f: Blob) => mergePdfs([await makePdf(1), f])],
    ['extract', (f: Blob) => extractPages(f, [0])],
    ['rotate', (f: Blob) => rotatePages(f, 90)],
    ['compress', (f: Blob) => bestEffortCompress(f)],
  ])('%s rejects corrupt PDF with friendly message', async (_name, fn) => {
    await expect(fn(corruptPdf())).rejects.toThrow(PDF_UNREADABLE_MESSAGE);
  });
  it('inspect rejects empty PDF', async () => {
    await expect(inspectPdf(new Blob([], { type: 'application/pdf' }))).rejects.toThrow(PDF_UNREADABLE_MESSAGE);
  });
});

describe('valid PDF operations (Task 3)', () => {
  it('merge combines page counts', async () => {
    expect((await inspectPdf(await mergePdfs([await makePdf(2), await makePdf(1)]))).pageCount).toBe(3);
  });
  it('extract returns requested pages', async () => {
    expect((await inspectPdf(await extractPages(await makePdf(3), [1]))).pageCount).toBe(1);
  });
  it('rotate applies rotation', async () => {
    const out = await rotatePages(await makePdf(2), 90);
    const doc = await PDFDocument.load(new Uint8Array(await out.arrayBuffer()));
    expect(doc.getPageCount()).toBe(2);
    expect(doc.getPage(0).getRotation().angle).toBe(90);
  });
  it('imagesToPdf rejects corrupt image friendly', async () => {
    await expect(imagesToPdf([new Blob(['not an image'])])).rejects.toThrow(/could not be opened/);
  });
});
