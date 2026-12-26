import { afterEach, expect, it, vi } from 'vitest';
import { degrees, PDFDocument, PDFName } from 'pdf-lib';
import { compressScans } from './scanCompression';
import { bestEffortCompress } from './pdf';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

// Synthetic JPEG frame headers with page IDs. Only browser codecs are doubled.
function jpeg(id: number, side = 100, size = 2000) {
  const bytes = new Uint8Array(size);
  bytes.set([255,216,255,192,0,17,8,side >> 8,side & 255,side >> 8,side & 255,3]);
  bytes[21] = id;
  return bytes;
}
async function fixture(count: number, side = 100, signed = false) {
  const doc = await PDFDocument.create();
  for (let i = 1; i <= count; i++) {
    const page = doc.addPage([200 + i, 300]);
    page.setRotation(degrees(90 * (i % 4)));
    page.drawImage(await doc.embedJpg(jpeg(i, side)));
  }
  if (signed) doc.catalog.set(PDFName.of('Perms'), doc.context.obj({ DocMDP: { Type: 'Sig', ByteRange: [0,1,2,3] } }));
  return new Blob([await doc.save() as BlobPart]);
}
function codecs(size = 100) {
  let live = 0, peak = 0;
  const decode = vi.fn(async (blob: Blob) => {
    peak = Math.max(++live, peak);
    let closed = false;
    return { width: 100, height: 100, id: new Uint8Array(await blob.arrayBuffer())[21],
      close() { if (!closed) live--; closed = true; } };
  });
  const encode = vi.fn((id: number, quality: number) => new Blob([jpeg(id,100,size)], { type: 'image/jpeg' }));
  vi.stubGlobal('createImageBitmap', decode);
  vi.stubGlobal('OffscreenCanvas', class {
    id = 0;
    getContext() { return { drawImage: (image: { id: number }) => { this.id = image.id; } }; }
    convertToBlob({ quality }: { quality: number }) { return encode(this.id, quality); }
  });
  return { decode, encode, usage: () => [live, peak] };
}

it('preserves numbered image order, page sizes and rotation at the requested quality, one bitmap at a time', async () => {
  const { encode, usage } = codecs();
  const file = await fixture(3);
  const result = await compressScans(file, 0.8, vi.fn());
  expect(result.pages, result.note).toBe(3);
  expect(result.blob.size).toBeLessThan(file.size);
  expect(encode.mock.calls).toEqual([[1,0.8],[2,0.8],[3,0.8]]);
  expect(usage()).toEqual([0,1]);
  const doc = await PDFDocument.load(await result.blob.arrayBuffer());
  expect(doc.getPages().map(p => [p.getWidth(),p.getRotation().angle])).toEqual([[201,90],[202,180],[203,270]]);
});

it('rejects reordered output even with the same page count', async () => {
  codecs();
  const file = await fixture(2);
  const save = PDFDocument.prototype.save;
  vi.spyOn(PDFDocument.prototype,'save').mockImplementationOnce(async function(this: PDFDocument) {
    const first = this.getPage(0);
    this.removePage(0);
    this.addPage(first);
    return save.call(this);
  });
  const result = await compressScans(file, 0.9, vi.fn());
  expect(result.blob).toBe(file);
  expect(result.note).toContain('could not be verified');
});

it('declines mixed pages with a covering rectangle', async () => {
  const doc = await PDFDocument.load(await (await fixture(1)).arrayBuffer());
  doc.getPage(0).drawRectangle({ x: 0, y: 0, width: 100, height: 100 });
  const file = new Blob([await doc.save() as BlobPart]);
  const { decode } = codecs();
  expect((await compressScans(file,0.8,vi.fn())).blob).toBe(file);
  expect(decode).not.toHaveBeenCalled();
});

it('keeps signed fixtures unchanged in both modes', async () => {
  const file = await fixture(1,100,true);
  for (const result of [await compressScans(file,0.7,vi.fn()), await bestEffortCompress(file)]) {
    expect(result.blob).toBe(file);
    expect(result.note).toContain('signature');
  }
});

it.each([[13,100],[1,3100],[5,3000]])('rejects %i pages of side %i before bitmap allocation', async (count, side) => {
  const { decode } = codecs();
  expect((await compressScans(await fixture(count,side),0.9,vi.fn())).note).toContain('megapixels');
  expect(decode).not.toHaveBeenCalled();
});

it('bounds input before reading, and declines unsupported content and larger encodings', async () => {
  const large = new Blob([new Uint8Array(8_000_001)]);
  const read = vi.spyOn(large,'arrayBuffer');
  expect((await compressScans(large,0.9,vi.fn())).blob).toBe(large);
  expect(read).not.toHaveBeenCalled();
  const blank = await PDFDocument.create();
  blank.addPage();
  const unsupported = new Blob([await blank.save() as BlobPart]);
  expect((await compressScans(unsupported,0.9,vi.fn())).note).toContain('RGB JPEG');
  codecs(3000);
  const file = await fixture(1);
  expect((await compressScans(file,0.7,vi.fn())).blob).toBe(file);
});
