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
