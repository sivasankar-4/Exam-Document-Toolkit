import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef } from 'pdf-lib';
import { hasSignature, jpegExifOrientation, signatureWarning } from './pdf';

export type ScanPair = { before: Blob; after: Blob };
const name = PDFName.of;
const unsupported = 'Scan mode needs one simple RGB JPEG per page, without forms or overlays. Keep the original or try Standard.';
const memory = 'Scan mode is limited to 8 MB, 12 pages, 9 megapixels per image and 36 megapixels total. Keep the original or use smaller scans.';
const failed = 'Scan compression could not be verified on this device. Keep the original or try Standard.';
class Skip extends Error {}
function check(condition: unknown, reason = unsupported): asserts condition {
  if (!condition) throw new Skip(reason);
}

// Check the JPEG itself before decoding. The PDF dimensions alone cannot bound bitmap allocation.
function dimensions(data: Uint8Array) {
  const word = (i: number) => data[i] * 256 + data[i + 1];
  check(word(0) === 0xffd8 && jpegExifOrientation(data) === 1);
  for (let i = 2; i + 9 < data.length;) {
    check(data[i] === 255);
    const marker = data[i + 1];
    const length = word(i + 2);
    check(length >= 2 && i + 2 + length <= data.length && marker !== 0xda);
    if (marker === 0xc0 || marker === 0xc2) {
      check(length === 17 && data[i + 4] === 8 && data[i + 9] === 3);
      const width = word(i + 7), height = word(i + 5);
      check(width && height && width <= 5200 && height <= 5200 && width * height <= 9_000_000, memory);
      return { width, height };
    }
    i += length + 2;
  }
  throw new Skip(unsupported);
}

// A resource alone may be unused, covered by redactions, or just a logo.
// Accept only simple transforms and a single draw of the selected scan.
async function drawing(stream: PDFRawStream, key: string) {
  const filter = stream.dict.lookup(name('Filter'));
  check(!filter || filter === name('FlateDecode'));
  check(!stream.dict.has(name('DecodeParms')) && stream.getContentsSize() <= 16384);
  const raw = new Blob([new Uint8Array(stream.getContents())]).stream();
  const reader = (filter ? raw.pipeThrough(new DecompressionStream('deflate')) : raw).getReader();
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      check(text.length + value.length <= 16384);
      text += new TextDecoder('ascii').decode(value);
    }
  } finally {
    await reader.cancel();
  }
  const tokens = text.trim().split(/\s+/);
  let draws = 0, depth = 0;
  for (let i = 0; i < tokens.length;) {
    const op = tokens[i++];
    if (op === 'q') depth++;
    else if (op === 'Q') check(--depth >= 0);
    else if (op === key && tokens[i++] === 'Do') draws++;
    else {
      const matrix = tokens.slice(i - 1, i + 5);
      check(matrix.length === 6 && matrix.every(v => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v)));
      i += 5;
      check(tokens[i++] === 'cm');
    }
  }
  check(draws === 1 && depth === 0);
  return text;
}

function inventory(doc: PDFDocument) {
  check(!doc.catalog.has(name('AcroForm')));
  const pages = doc.getPages();
  check(pages.length > 0 && pages.length <= 12 && pages.length === doc.getPageCount(), memory);
  const used = new Set<string>();
  let pixels = 0;
  return pages.map(page => {
    check(!page.node.Annots()?.size());
    const objects = page.node.Resources()?.lookupMaybe(name('XObject'), PDFDict);
    check(objects && objects.keys().length === 1);
    const [[key, ref]] = objects.entries();
    check(ref instanceof PDFRef && !used.has(ref.toString()));
    used.add(ref.toString());
    const image = doc.context.lookup(ref);
    check(image instanceof PDFRawStream);
    const dict = image.dict;
    const get = (k: string) => dict.lookup(name(k))?.toString();
    check(get('Subtype') === '/Image' && get('Filter') === '/DCTDecode' &&
      get('ColorSpace') === '/DeviceRGB' && get('BitsPerComponent') === '8');
    check(dict.keys().every(k => ['Type','Subtype','Filter','ColorSpace','BitsPerComponent','Width','Height','Length','Interpolate'].includes(k.decodeText())));
    const data = image.getContents();
    const { width, height } = dimensions(data);
    check(Number(get('Width')) === width && Number(get('Height')) === height);
    pixels += width * height;
    check(pixels <= 36_000_000, memory);
    // Keep the original page tree and drawing instructions. Recheck their identities after save.
    const contents = page.node.Contents();
    if (contents instanceof PDFArray) check(contents.size() === 1);
    const stream = contents instanceof PDFArray ? contents.lookup(0) : contents;
    check(stream instanceof PDFRawStream);
    const identity = JSON.stringify([page.ref, key.toString(), ref.toString(), page.node.get(name('Contents'))?.toString(),
      page.getMediaBox(), page.getCropBox(), page.getRotation().angle, width, height]);
    return { identity, ref, dict, data, width, height, stream, key: key.toString() };
  });
}

async function encode(source: Blob, width: number, height: number, quality: number) {
  const bitmap = await createImageBitmap(source, { imageOrientation: 'none' });
  let canvas: OffscreenCanvas | undefined;
  try {
    check(bitmap.width === width && bitmap.height === height, failed);
    canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d');
    check(ctx, failed);
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const result = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    check(result.type === 'image/jpeg' && result.size > 0, failed);
    return result;
  } finally {
    bitmap.close();
    if (canvas) canvas.width = canvas.height = 0;
  }
}

export async function compressScans(file: Blob, quality: number, progress: (message: string) => void) {
  try {
    check(file.size <= 8_000_000, memory);
    check([0.9, 0.8, 0.7].includes(quality), failed);
    progress('Checking scan format and page limits.');
    const load = (bytes: ArrayBuffer | Uint8Array) => PDFDocument.load(bytes, { updateMetadata: false, throwOnInvalidObject: true });
    const doc = await load(await file.arrayBuffer());
    check(!hasSignature(doc), signatureWarning);
    const pages = inventory(doc);
    const instructions = [];
    for (const page of pages) instructions.push(await drawing(page.stream, page.key));
    check(typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function', failed);
    const scans: ScanPair[] = [];
    const expected: Uint8Array[] = [];
    let changed = 0;
    for (const { data, width, height, ref, dict } of pages) {
      progress('Processing scan ' + (scans.length + 1) + ' of ' + pages.length);
      const before = new Blob([new Uint8Array(data)], { type: 'image/jpeg' });
      const candidate = await encode(before, width, height, quality);
      const after = candidate.size < before.size ? candidate : before;
      scans.push({ before, after });
      if (after === before) {
        expected.push(data);
        continue;
      }
      const bytes = new Uint8Array(await after.arrayBuffer());
      doc.context.assign(ref, PDFRawStream.of(dict.clone(), bytes));
      expected.push(bytes);
      changed++;
    }
    const unchanged = 'No smaller scan copy at this quality. Keep the original.';
    check(changed, unchanged);
    progress('Checking page order, dimensions and saved images.');
    const out = await doc.save({ updateFieldAppearances: false });
    check(out.length < file.size, unchanged);
    const saved = inventory(await load(out));
    check(saved.length === pages.length, failed);
    for (const [i, page] of saved.entries()) {
      progress('Verifying page ' + (i + 1) + ' of ' + saved.length);
      check(await drawing(page.stream, page.key) === instructions[i], failed);
      check(page.identity === pages[i].identity && page.data.length === expected[i].length &&
        page.data.every((byte, j) => byte === expected[i][j]), failed);
      const bitmap = await createImageBitmap(scans[i].after);
      const valid = bitmap.width === page.width && bitmap.height === page.height;
      bitmap.close();
      check(valid, failed);
    }
    return { blob: new Blob([out.buffer as ArrayBuffer], { type: 'application/pdf' }), pages: saved.length, scans,
      note: 'Re-encoded ' + changed + ' of ' + pages.length + ' scans. Page order and dimensions checked. Review readability yourself.' };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    return { blob: file, pages: 0, note: error instanceof Skip ? error.message : failed };
  }
}
