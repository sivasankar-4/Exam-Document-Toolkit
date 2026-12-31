import { decodePDFRawStream, degrees, PDFArray, PDFDocument, PDFName, PDFRawStream, rgb } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { A4_LIMITS, a4Error, inspectA4, resizeToA4 } from './a4';
import { A4 } from './imagePage';
import { PDF_UNREADABLE_MESSAGE, signatureWarning } from './pdf';

async function sample(setup: (doc: PDFDocument) => void) {
  const doc = await PDFDocument.create();
  setup(doc);
  return new File([new Uint8Array(await doc.save())], 'synthetic.pdf', { type: 'application/pdf' });
}

function stream(doc: PDFDocument, i: number, position: number) {
  const list = doc.getPage(i).node.lookup(PDFName.Contents, PDFArray);
  return list.lookup(position, PDFRawStream);
}

describe('Fit to A4', () => {
  it('keeps the four crop corners, rotation, vector text and order without stretching or exposing margins', async () => {
    const file = await sample(doc => {
      for (const angle of [0, 90, 180, 270]) {
        const page = doc.addPage();
        page.setMediaBox(-60, 20, 400, 500);
        page.setCropBox(-30, 60, 200, 320);
        page.setRotation(degrees(angle));
        // Outside the visible box. New paper margins must stay blank.
        page.drawRectangle({ x: -50, y: 65, width: 10, height: 20, color: rgb(1, 0, 0) });
        for (const [x, y] of [[-30, 60], [162, 60], [162, 372], [-30, 372]]) {
          page.drawRectangle({ x, y, width: 8, height: 8, color: rgb(0, 0, 1) });
        }
        page.drawText('Rotation ' + angle, { x: -15, y: 200, size: 12 });
      }
    });
    expect(await inspectA4(file)).toBe(4);
    const original = await PDFDocument.load(await file.arrayBuffer());
    const progress = vi.fn();
    const output = await PDFDocument.load(await resizeToA4(file, progress));
    expect(progress.mock.calls).toEqual([[1, 4], [2, 4], [3, 4], [4, 4]]);
    expect(output.getPageCount()).toBe(4);
    output.getPages().forEach((page, i) => {
      const width = i % 2 ? A4[1] : A4[0];
      const height = i % 2 ? A4[0] : A4[1];
      expect(page.getCropBox()).toEqual({ x: 0, y: 0, width, height });
      expect(page.getRotation().angle).toBe(0);
      const commands = new TextDecoder().decode(decodePDFRawStream(stream(output, i, 0)).decode());
      expect(commands).toContain('-30 60 200 320 re\nW\nn');
      const [a, b, c, d, e, f] = commands.split(' cm')[0].split(' ').map(Number);
      const scale = A4[1] / 320;
      const inset = (A4[0] - 200 * scale) / 2;
      const left = i % 2 ? 0 : inset;
      const bottom = i % 2 ? inset : 0;
      const corners = [[left, bottom], [width - left, bottom], [width - left, height - bottom], [left, height - bottom]];
      [[-30, 60], [170, 60], [170, 380], [-30, 380]].forEach(([x, y], j) => {
        const [xOut, yOut] = corners[(j + 4 - i) % 4];
        expect(a * x + c * y + e).toBeCloseTo(xOut, 5);
        expect(b * x + d * y + f).toBeCloseTo(yOut, 5);
      });
      expect(page.node.Resources()?.has(PDFName.Font)).toBe(true);
      expect(stream(output, i, 1).getContents()).toEqual(stream(original, i, 0).getContents());
    });
  });

  it('clips a crop extending outside the media box and preserves blank pages', async () => {
    const file = await sample(doc => {
      const page = doc.addPage([200, 300]);
      page.setCropBox(-100, -50, 500, 320);
      page.drawText('Page one');
      doc.addPage([500, 200]);
    });
    const result = await PDFDocument.load(await resizeToA4(file, vi.fn()));
    expect(new TextDecoder().decode(decodePDFRawStream(stream(result, 0, 0)).decode())).toContain('0 0 200 270 re\nW\nn');
    expect(result.getPage(1).getSize()).toEqual({ width: A4[1], height: A4[0] });
  });

  it('protects possible signatures both on selection and in a direct worker export', async () => {
    for (const file of [
      await sample(doc => { doc.addPage(); doc.catalog.set(PDFName.of('Perms'), doc.context.obj({})); }),
      await sample(doc => { doc.addPage(); doc.context.register(doc.context.obj({ Type: 'Sig', ByteRange: [0, 2, 8, 9] })); }),
    ]) {
      await expect(inspectA4(file)).rejects.toThrow(signatureWarning);
      await expect(resizeToA4(file, vi.fn())).rejects.toThrow(signatureWarning);
    }
    expect(a4Error(new Error(signatureWarning))).toBe(signatureWarning);
    expect(a4Error(new Error('internal implementation details'))).toBeNull();
  });

  it('withholds forms, annotated pages, layers, invalid rotations and empty crop intersections', async () => {
    for (const file of [
      await sample(doc => { doc.addPage(); doc.getForm().createTextField('Applicant'); }),
      await sample(doc => doc.addPage().node.set(PDFName.Annots, doc.context.obj([{ Subtype: 'Text' }]))),
      await sample(doc => { doc.addPage(); doc.catalog.set(PDFName.of('OCProperties'), doc.context.obj({})); }),
      await sample(doc => doc.addPage().node.set(PDFName.Rotate, doc.context.obj(35))),
      await sample(doc => doc.addPage([200, 300]).setCropBox(250, 350, 10, 10)),
    ]) {
      await expect(inspectA4(file)).rejects.toThrow(/flat PDF|unsupported dimensions/);
      await expect(resizeToA4(file, vi.fn())).rejects.toThrow(/flat PDF|unsupported dimensions/);
    }
  });

  it('enforces file, page and output budgets and handles unreadable input', async () => {
    await expect(inspectA4(new File(['bad'], 'bad.pdf'))).rejects.toThrow(PDF_UNREADABLE_MESSAGE);
    await expect(inspectA4({ size: 20_000_001 } as File)).rejects.toThrow('20 MB');
    const many = await sample(doc => { for (let i = 0; i < 101; i++) doc.addPage(); });
    await expect(resizeToA4(many, vi.fn())).rejects.toThrow('100 pages');
    const original = A4_LIMITS.outputBytes;
    try {
      Object.assign(A4_LIMITS, { outputBytes: 1 });
      await expect(resizeToA4(await sample(doc => doc.addPage()), vi.fn())).rejects.toThrow('40 MB');
    } finally {
      Object.assign(A4_LIMITS, { outputBytes: original });
    }
  });
});
