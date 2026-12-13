import { PDFArray, PDFDocument, decodePDFRawStream } from 'pdf-lib';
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
  isReadableImage,
  isReadablePdf,
  jpegExifOrientation,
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

/** Minimal JPEG (stored w×h) carrying an EXIF Orientation tag. */
function exifJpeg(width: number, height: number, orientation: number): Uint8Array {
  const tiff = [
    0x49, 0x49, 0x2a, 0x00, 8, 0, 0, 0, // little-endian TIFF, IFD0 at offset 8
    1, 0, // one entry
    0x12, 0x01, 3, 0, 1, 0, 0, 0, orientation, 0, 0, 0, // tag 0x0112, SHORT, count 1
    0, 0, 0, 0,
  ];
  const segment = (marker: number, data: number[]) => [
    0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 0xff, ...data,
  ];
  const app1 = segment(0xe1, [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]); // "Exif\0\0"
  const sof = segment(0xc0, [
    8, height >> 8, height & 0xff, width >> 8, width & 0xff, 3,
    1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1,
  ]);
  const sos = segment(0xda, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0]);
  return new Uint8Array([0xff, 0xd8, ...app1, ...sof, ...sos, 0x00, 0x3f, 0x00, 0xff, 0xd9]);
}

/**
 * Page-space corners of the drawn image's unit square, from the content
 * stream's cm operators. Corners are [bottom-left, bottom-right, top-left,
 * top-right] of the stored image.
 */
async function drawnImageCorners(pdf: Blob): Promise<Array<[number, number]>> {
  const doc = await PDFDocument.load(new Uint8Array(await pdf.arrayBuffer()));
  const contents = doc.getPage(0).node.Contents() as PDFArray;
  let text = '';
  for (let i = 0; i < contents.size(); i++) {
    const stream = doc.context.lookup(contents.get(i)) as Parameters<typeof decodePDFRawStream>[0];
    text += new TextDecoder().decode(decodePDFRawStream(stream).decode());
  }
  const matrices = [...text.matchAll(/([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+) cm/g)]
    .map((m) => m.slice(1).map(Number));
  expect(matrices.length).toBeGreaterThan(0);
  const apply = ([a, b, c, d, e, f]: number[], [x, y]: [number, number]): [number, number] =>
    [a * x + c * y + e, b * x + d * y + f];
  const unitCorners: Array<[number, number]> = [[0, 0], [1, 0], [0, 1], [1, 1]];
  return unitCorners.map((corner) =>
    matrices.reduceRight<[number, number]>((point, matrix) => apply(matrix, point), corner));
}

describe('EXIF orientation in Images to PDF (FUNC-010)', () => {
  it('parses Orientation 6 and 8, and defaults to 1 without EXIF', () => {
    expect(jpegExifOrientation(exifJpeg(500, 400, 6))).toBe(6);
    expect(jpegExifOrientation(exifJpeg(500, 400, 8))).toBe(8);
    expect(jpegExifOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBe(1);
    expect(jpegExifOrientation(new Uint8Array([1, 2, 3]))).toBe(1);
  });

  it.each([
    [6, 'right'],
    [8, 'left'],
  ] as const)('Orientation %i embeds a stored-landscape photo upright (portrait)', async (orientation, topSide) => {
    const pdf = await imagesToPdf([
      new Blob([exifJpeg(500, 400, orientation).buffer as ArrayBuffer], { type: 'image/jpeg' }),
    ]);
    const corners = await drawnImageCorners(pdf);
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    const boxWidth = Math.max(...xs) - Math.min(...xs);
    const boxHeight = Math.max(...ys) - Math.min(...ys);
    // Stored 500×400 landscape must display as portrait.
    expect(boxHeight).toBeGreaterThan(boxWidth);
    // The stored top edge (corners 2 and 3) lands on the side the rotation
    // requires: right for Orientation 6 (rotate clockwise), left for 8.
    const topEdgeX = corners[2][0];
    expect(corners[3][0]).toBeCloseTo(topEdgeX, 3);
    if (topSide === 'right') expect(topEdgeX).toBeCloseTo(Math.max(...xs), 3);
    else expect(topEdgeX).toBeCloseTo(Math.min(...xs), 3);
  });

  it('Orientation 1 keeps the stored landscape shape', async () => {
    const pdf = await imagesToPdf([
      new Blob([exifJpeg(500, 400, 1).buffer as ArrayBuffer], { type: 'image/jpeg' }),
    ]);
    const corners = await drawnImageCorners(pdf);
    const xs = corners.map(([x]) => x);
    const ys = corners.map(([, y]) => y);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(Math.max(...ys) - Math.min(...ys));
  });
});

describe('validate-on-add helpers and named failures (LIVE-002)', () => {
  it('isReadablePdf accepts a real PDF and rejects fake/corrupt files', async () => {
    expect(await isReadablePdf(await makePdf(1))).toBe(true);
    expect(await isReadablePdf(new Blob(['not a pdf'], { type: 'application/pdf' }))).toBe(false);
    expect(await isReadablePdf(corruptPdf())).toBe(false);
    expect(await isReadablePdf(new Blob([], { type: 'application/pdf' }))).toBe(false);
  });

  it('isReadableImage accepts a JPEG and rejects non-image/corrupt files', async () => {
    expect(await isReadableImage(
      new Blob([exifJpeg(500, 400, 1).buffer as ArrayBuffer], { type: 'image/jpeg' }),
    )).toBe(true);
    expect(await isReadableImage(new Blob(['not an image'], { type: 'image/jpeg' }))).toBe(false);
    expect(await isReadableImage(new Blob([], { type: 'image/png' }))).toBe(false);
  });

  it('merge failure names the bad file', async () => {
    const fake = new File(['not a pdf'], 'fake.pdf', { type: 'application/pdf' });
    await expect(mergePdfs([await makePdf(1), fake]))
      .rejects.toThrow(/"fake\.pdf" could not be opened/);
  });

  it('images failure names the bad file', async () => {
    const fake = new File(['not an image'], 'fake.jpg', { type: 'image/jpeg' });
    await expect(imagesToPdf([fake])).rejects.toThrow(/"fake\.jpg" could not be opened/);
  });
});
