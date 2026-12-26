import { PDFDocument } from 'pdf-lib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentSpec } from '../types';
import { detectFormat, validateFile, type ValidationReport } from './validate';
import { bestEffortCompress, inspectPdf } from '../processing/pdf';

/**
 * Unit tests for the universal validation engine (blueprint §3H).
 *
 * Image decoding goes through createImageBitmap, which does not exist in
 * Node; it is stubbed here with controllable dimensions. Everything else —
 * magic-byte detection, size rules, PDF parsing via pdf-lib — runs for real.
 */

let stubWidth = 200;
let stubHeight = 300;

beforeEach(() => {
  stubWidth = 200;
  stubHeight = 300;
  vi.stubGlobal('createImageBitmap', async () => ({
    width: stubWidth,
    height: stubHeight,
    close: () => undefined,
  }));
});

function jpegBytes(length = 64): Uint8Array {
  const bytes = new Uint8Array(length);
  bytes[0] = 0xff;
  bytes[1] = 0xd8;
  bytes[2] = 0xff;
  bytes[3] = 0xe0;
  return bytes;
}

function pngBytes(length = 64): Uint8Array {
  const bytes = new Uint8Array(length);
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  signature.forEach((b, i) => {
    bytes[i] = b;
  });
  return bytes;
}

async function realPdfBytes(pages = 1): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage([200, 200]);
  return doc.save();
}

function spec(partial: Partial<DocumentSpec>): DocumentSpec {
  return {
    key: 'test',
    documentTypeCode: 'PHOTOGRAPH',
    documentTypeName: 'Photograph',
    mandatory: true,
    acceptedInputFormats: null,
    outputFormat: null,
    minSizeBytes: null,
    maxSizeBytes: null,
    widthPx: null,
    heightPx: null,
    minWidthPx: null,
    maxWidthPx: null,
    minHeightPx: null,
    maxHeightPx: null,
    aspectRatio: null,
    backgroundRule: null,
    additionalInstructions: null,
    sourceReference: null,
    needsReview: false,
    ...partial,
  };
}

function check(report: ValidationReport, name: string) {
  const found = report.checks.find((c) => c.name === name);
  if (!found) throw new Error(`Check "${name}" not present in report`);
  return found;
}

describe('worked examples shown to applicants', () => {
  it.each([
    [233_768, 193_210, 200_000],
    [124_677, 71_183, 100_000],
  ])('checks the measured JPEG sizes from %i to %i bytes', async (before, after, maxSizeBytes) => {
    const limits = { minSizeBytes: 10_000, maxSizeBytes };
    for (const size of [before, maxSizeBytes + 1]) {
      expect((await validateFile(jpegBytes(size), spec(limits))).overall).toBe('FAIL');
    }
    expect((await validateFile(jpegBytes(after), spec(limits))).overall).toBe('PASS');
    expect((await validateFile(jpegBytes(after), spec({ ...limits, backgroundRule: 'White background' }))).overall).toBe('REVIEW');
  });

  it('reopens the ten-page sample after it crosses the example 4 KB limit', async () => {
    const doc = await PDFDocument.create();
    for (let i = 1; i <= 10; i++) doc.addPage().drawText('Sample page ' + i);
    const input = new Blob([new Uint8Array(await doc.save({ useObjectStreams: false }))], { type: 'application/pdf' });
    expect(input.size).toBe(6119);
    const { blob } = await bestEffortCompress(input);
    expect(blob.size).toBeLessThan(4000);
    expect(Math.abs(blob.size - 2680)).toBeLessThan(50);
    expect((await inspectPdf(blob)).pageCount).toBe(10);
  });
});

describe('detectFormat (magic bytes)', () => {
  it('detects JPEG from its signature', () => {
    expect(detectFormat(jpegBytes())).toBe('JPEG');
  });

  it('detects PNG from its 8-byte signature', () => {
    expect(detectFormat(pngBytes())).toBe('PNG');
  });

  it('detects PDF from the %PDF- header', async () => {
    expect(detectFormat(await realPdfBytes())).toBe('PDF');
  });

  it('returns UNKNOWN for plain text', () => {
    expect(detectFormat(new TextEncoder().encode('hello world'))).toBe('UNKNOWN');
  });

  it('returns UNKNOWN for empty input', () => {
    expect(detectFormat(new Uint8Array(0))).toBe('UNKNOWN');
  });

  it('returns UNKNOWN for a truncated JPEG signature', () => {
    expect(detectFormat(new Uint8Array([0xff, 0xd8]))).toBe('UNKNOWN');
  });

  it('does not trust a JPEG name on PNG bytes', () => {
    // Detection is by signature only; there is no filename input at all.
    expect(detectFormat(pngBytes())).toBe('PNG');
  });
});

describe('validateFile — format and integrity', () => {
  it('passes a well-formed JPEG with no spec rules', async () => {
    const report = await validateFile(jpegBytes(), null);
    expect(report.overall).toBe('PASS');
    expect(report.detectedFormat).toBe('JPEG');
    expect(report.widthPx).toBe(200);
    expect(report.heightPx).toBe(300);
    expect(check(report, 'File format').status).toBe('PASS');
  });

  it('fails an unrecognised file', async () => {
    const report = await validateFile(new TextEncoder().encode('not an image'), null);
    expect(report.overall).toBe('FAIL');
    expect(report.detectedFormat).toBeNull();
    expect(check(report, 'File format').status).toBe('FAIL');
  });

  it('fails when the required output format differs from the detected format', async () => {
    const report = await validateFile(jpegBytes(), spec({ outputFormat: 'PNG' }));
    expect(check(report, 'Required format').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
  });

  it('passes when the required output format matches', async () => {
    const report = await validateFile(pngBytes(), spec({ outputFormat: 'PNG' }));
    expect(check(report, 'Required format').status).toBe('PASS');
    expect(report.overall).toBe('PASS');
  });

  it('fails MIME consistency when the declared type contradicts the signature', async () => {
    const report = await validateFile(jpegBytes(), null, { declaredMime: 'image/png' });
    expect(check(report, 'MIME type consistency').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
  });

  it('passes MIME consistency when the declared type matches the signature', async () => {
    const report = await validateFile(jpegBytes(), null, { declaredMime: 'image/jpeg' });
    expect(check(report, 'MIME type consistency').status).toBe('PASS');
  });

  it('raises REVIEW when the file format is outside the accepted list', async () => {
    const report = await validateFile(jpegBytes(), spec({ acceptedInputFormats: ['PNG'] }));
    expect(check(report, 'Accepted formats').status).toBe('REVIEW');
    expect(report.overall).toBe('REVIEW');
  });
});

describe('validateFile — file size rules', () => {
  it('fails below the minimum size', async () => {
    const report = await validateFile(jpegBytes(64), spec({ minSizeBytes: 100 }));
    expect(check(report, 'Minimum file size').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
  });

  it('passes exactly at the minimum size', async () => {
    const report = await validateFile(jpegBytes(100), spec({ minSizeBytes: 100 }));
    expect(check(report, 'Minimum file size').status).toBe('PASS');
  });

  it('fails above the maximum size', async () => {
    const report = await validateFile(jpegBytes(2048), spec({ maxSizeBytes: 1024 }));
    expect(check(report, 'Maximum file size').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
  });

  it('passes exactly at the maximum size', async () => {
    const report = await validateFile(jpegBytes(1024), spec({ maxSizeBytes: 1024 }));
    expect(check(report, 'Maximum file size').status).toBe('PASS');
  });

  it('passes inside a min–max range and reports the real byte size', async () => {
    const report = await validateFile(jpegBytes(500), spec({ minSizeBytes: 100, maxSizeBytes: 1000 }));
    expect(report.overall).toBe('PASS');
    expect(report.sizeBytes).toBe(500);
  });
});

describe('validateFile — image dimensions and aspect ratio', () => {
  it('passes exact dimensions that match', async () => {
    const report = await validateFile(jpegBytes(), spec({ widthPx: 200, heightPx: 300 }));
    expect(check(report, 'Exact dimensions').status).toBe('PASS');
    expect(report.overall).toBe('PASS');
  });

  it('fails exact dimensions that do not match', async () => {
    const report = await validateFile(jpegBytes(), spec({ widthPx: 350, heightPx: 470 }));
    expect(check(report, 'Exact dimensions').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
  });

  it('passes width/height inside the permitted ranges', async () => {
    const report = await validateFile(
      jpegBytes(),
      spec({ minWidthPx: 100, maxWidthPx: 400, minHeightPx: 100, maxHeightPx: 400 }),
    );
    expect(check(report, 'Width range').status).toBe('PASS');
    expect(check(report, 'Height range').status).toBe('PASS');
  });

  it('fails width below the permitted range', async () => {
    stubWidth = 50;
    const report = await validateFile(jpegBytes(), spec({ minWidthPx: 100 }));
    expect(check(report, 'Width range').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
  });

  it('fails height above the permitted range', async () => {
    stubHeight = 900;
    const report = await validateFile(jpegBytes(), spec({ maxHeightPx: 400 }));
    expect(check(report, 'Height range').status).toBe('FAIL');
  });

  it('passes a matching aspect ratio (2:3 for 200×300)', async () => {
    const report = await validateFile(jpegBytes(), spec({ aspectRatio: '2:3' }));
    expect(check(report, 'Aspect ratio').status).toBe('PASS');
  });

  it('fails a mismatched aspect ratio', async () => {
    const report = await validateFile(jpegBytes(), spec({ aspectRatio: '1:1' }));
    expect(check(report, 'Aspect ratio').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
  });

  it('raises REVIEW for an aspect ratio that cannot be parsed', async () => {
    const report = await validateFile(jpegBytes(), spec({ aspectRatio: 'portrait orientation' }));
    expect(check(report, 'Aspect ratio').status).toBe('REVIEW');
    expect(report.overall).toBe('REVIEW');
  });
});

describe('validateFile — REVIEW cases and aggregation', () => {
  it('raises REVIEW for a background rule (cannot be auto-verified)', async () => {
    const report = await validateFile(jpegBytes(), spec({ backgroundRule: 'White background' }));
    expect(check(report, 'Background rule').status).toBe('REVIEW');
    expect(report.overall).toBe('REVIEW');
  });

  it('raises REVIEW when the specification itself is flagged needs-review', async () => {
    const report = await validateFile(jpegBytes(), spec({ needsReview: true }));
    expect(check(report, 'Specification review flag').status).toBe('REVIEW');
    expect(report.overall).toBe('REVIEW');
  });

  it('FAIL dominates REVIEW in the overall result', async () => {
    const report = await validateFile(
      jpegBytes(2048),
      spec({ maxSizeBytes: 1024, backgroundRule: 'White background', needsReview: true }),
    );
    expect(report.checks.some((c) => c.status === 'REVIEW')).toBe(true);
    expect(report.checks.some((c) => c.status === 'FAIL')).toBe(true);
    expect(report.overall).toBe('FAIL');
  });
});

describe('validateFile — PDF handling', () => {
  it('passes a readable PDF and counts its pages', async () => {
    const report = await validateFile(await realPdfBytes(2), null);
    expect(report.detectedFormat).toBe('PDF');
    expect(report.pdfPageCount).toBe(2);
    expect(check(report, 'PDF readability').status).toBe('PASS');
    expect(report.overall).toBe('PASS');
  });

  it('passes when the page count matches the expectation', async () => {
    const report = await validateFile(await realPdfBytes(3), null, { expectedPdfPages: 3 });
    expect(check(report, 'PDF page count').status).toBe('PASS');
  });

  it('fails when the page count differs from the expectation', async () => {
    const report = await validateFile(await realPdfBytes(1), null, { expectedPdfPages: 4 });
    expect(check(report, 'PDF page count').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
  });

  it('fails a file that has a PDF header but is not a readable PDF', async () => {
    const corrupt = new TextEncoder().encode('%PDF-1.7 this is not a real pdf body at all');
    const report = await validateFile(corrupt, null);
    expect(check(report, 'PDF readability').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
    expect(report.pdfPageCount).toBeNull();
  });

  it('rechecks a PDF that is still too large after best-effort compression', async () => {
    const original = new Blob([(await realPdfBytes(1)).slice()], { type: 'application/pdf' });
    const compressed = await bestEffortCompress(original);
    for (const file of [original, compressed.blob]) {
      const report = await validateFile(await file.arrayBuffer(), spec({ maxSizeBytes: 10 }));
      const size = check(report, 'Maximum file size');
      expect(size.status).toBe('FAIL');
      expect(size.action).toMatch(/best[- ]effort/i);
      expect(size.action).toMatch(/recheck.*same limit/i);
      expect(size.action).not.toMatch(/compresses to the allowed range/i);
      expect(report.overall).toBe('FAIL');
    }
  });
});

describe('validateFile — plain-English guidance fields (UI spec §9/§13)', () => {
  it('every check carries requirement, actual, expected and action', async () => {
    const report = await validateFile(jpegBytes(100), spec({ minSizeBytes: 10, maxSizeBytes: 200 }));
    expect(report.checks.length).toBeGreaterThan(0);
    for (const c of report.checks) {
      expect(c.requirement.length).toBeGreaterThan(0);
      expect(c.actual.length).toBeGreaterThan(0);
      expect(c.expected.length).toBeGreaterThan(0);
      expect(c.action.length).toBeGreaterThan(0);
    }
  });

  it('an oversize file explains the limit and how to fix it', async () => {
    const report = await validateFile(jpegBytes(500), spec({ maxSizeBytes: 200 }));
    const c = check(report, 'Maximum file size');
    expect(c.status).toBe('FAIL');
    expect(c.expected).toContain('200');
    expect(c.actual).toContain('500');
    expect(c.action).toMatch(/larger than the allowed size/i);
  });

  it('an undersize file explains the minimum and how to fix it', async () => {
    const report = await validateFile(jpegBytes(50), spec({ minSizeBytes: 100 }));
    const c = check(report, 'Minimum file size');
    expect(c.status).toBe('FAIL');
    expect(c.action).toMatch(/smaller than the allowed minimum/i);
    expect(c.action).toMatch(/compression is automatic/i);
    expect(c.action).toMatch(/pixel dimensions if your exam allows/i);
    expect(c.action).not.toMatch(/less compression/i);
  });

  it('wrong dimensions say what was measured and what was required', async () => {
    stubWidth = 100;
    stubHeight = 100;
    const report = await validateFile(jpegBytes(100), spec({ widthPx: 200, heightPx: 300 }));
    const c = check(report, 'Exact dimensions');
    expect(c.status).toBe('FAIL');
    expect(c.actual).toContain('100 × 100');
    expect(c.expected).toContain('200 × 300');
    expect(c.action).toMatch(/resizes to the exact required dimensions/i);
  });

  it('an unrecognised file tells the user to re-export, not rename', async () => {
    const report = await validateFile(new Uint8Array([1, 2, 3, 4]), spec({}));
    const c = check(report, 'File format');
    expect(c.status).toBe('FAIL');
    expect(c.action).toMatch(/Do not just rename/i);
  });

  it('a passing check says no action is needed', async () => {
    const report = await validateFile(jpegBytes(100), spec({ minSizeBytes: 10, maxSizeBytes: 200 }));
    const c = check(report, 'Maximum file size');
    expect(c.status).toBe('PASS');
    expect(c.action).toBe('No action needed.');
  });

  it('a background rule asks for a visual check with a concrete next step', async () => {
    const report = await validateFile(jpegBytes(100), spec({ backgroundRule: 'White background' }));
    const c = check(report, 'Background rule');
    expect(c.status).toBe('REVIEW');
    expect(c.action).toMatch(/Look at the prepared image/i);
  });
});

describe('validateFile — batch A2 (FUNC-004 / FUNC-005)', () => {
  it('FUNC-004: a zero-page PDF FAILs overall', async () => {
    const zeroPage = new TextEncoder().encode(
      '%PDF-1.4\n'
      + '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'
      + '2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n'
      + 'trailer\n<< /Root 1 0 R >>\n%%EOF',
    );
    const report = await validateFile(zeroPage, null);
    expect(report.pdfPageCount).toBe(0);
    expect(check(report, 'PDF page count').status).toBe('FAIL');
    expect(report.overall).toBe('FAIL');
  });

  it('FUNC-004: a one-page PDF passes the page-count check', async () => {
    const report = await validateFile(await realPdfBytes(1), null);
    expect(check(report, 'PDF page count').status).toBe('PASS');
    expect(report.overall).toBe('PASS');
  });

  it('FUNC-005: width-only exact spec is checked (pass and fail)', async () => {
    stubWidth = 400;
    stubHeight = 500;
    const pass = await validateFile(jpegBytes(), spec({ widthPx: 400, heightPx: null }));
    expect(check(pass, 'Exact width').status).toBe('PASS');
    expect(pass.overall).toBe('PASS');

    const fail = await validateFile(jpegBytes(), spec({ widthPx: 999, heightPx: null }));
    expect(check(fail, 'Exact width').status).toBe('FAIL');
    expect(fail.overall).toBe('FAIL');
  });

  it('FUNC-005: height-only exact spec is checked (pass and fail)', async () => {
    stubWidth = 400;
    stubHeight = 500;
    const pass = await validateFile(jpegBytes(), spec({ widthPx: null, heightPx: 500 }));
    expect(check(pass, 'Exact height').status).toBe('PASS');
    expect(pass.overall).toBe('PASS');

    const fail = await validateFile(jpegBytes(), spec({ widthPx: null, heightPx: 999 }));
    expect(check(fail, 'Exact height').status).toBe('FAIL');
    expect(fail.overall).toBe('FAIL');
  });
});
