import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { PDF_UNREADABLE_MESSAGE, inspectPdf, isUnreadablePdfError, mergePdfs } from './pdf';

async function makePdf(pages: number): Promise<Blob> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([300, 400]);
  const bytes = await doc.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}

describe('malformed PDF hardening (Task 3 final)', () => {
  it('rejects truncated PDF', async () => {
    const valid = await makePdf(2);
    const bytes = new Uint8Array(await valid.arrayBuffer());
    const truncated = new Blob([bytes.slice(0, Math.floor(bytes.length / 3)).buffer as ArrayBuffer], { type: 'application/pdf' });
    await expect(inspectPdf(truncated)).rejects.toThrow(PDF_UNREADABLE_MESSAGE);
    await expect(mergePdfs([await makePdf(1), truncated])).rejects.toThrow(PDF_UNREADABLE_MESSAGE);
  });
  it('rejects PDF declaring encryption (not a real password-encrypted file)', async () => {
    const encrypted = new Blob([
      '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
      '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
      '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]>>endobj\n' +
      '4 0 obj<</Filter/Standard/V 1/R 2/O(12345678901234567890123456789012)/U(12345678901234567890123456789012)/P -44>>endobj\n' +
      'trailer<</Size 5/Root 1 0 R/Encrypt 4 0 R>>\n%%EOF',
    ], { type: 'application/pdf' });
    await expect(inspectPdf(encrypted)).rejects.toThrow(PDF_UNREADABLE_MESSAGE);
  });
  it('classifies encryption/structural errors as unreadable, not programming errors', () => {
    expect(isUnreadablePdfError(new Error('Input document to `PDFDocument.load` is encrypted.'))).toBe(true);
    expect(isUnreadablePdfError(new Error("Cannot read properties of undefined (reading 'Pages')"))).toBe(true);
    expect(isUnreadablePdfError(new TypeError('x is not a function'))).toBe(false);
  });
});
