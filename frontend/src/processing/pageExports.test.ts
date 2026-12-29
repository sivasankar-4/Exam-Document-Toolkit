import JSZip from 'jszip';
import { degrees, PDFDocument, PDFName } from 'pdf-lib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { inspectForExport, PAGE_EXPORT_LIMITS, pageExportError, workerStopped, workerUnavailable } from './pageExports';
import { PDF_UNREADABLE_MESSAGE, signatureWarning } from './pdf';
import { executePdfJob, type JobMessage } from './pdfJob';
import { runPdfJob } from './pdfJobClient';

async function sample(count = 3, change?: (doc: PDFDocument) => void) {
  const doc = await PDFDocument.create();
  for (let n = 1; n <= count; n++) {
    const page = doc.addPage([200 + n, 300]);
    page.setRotation(degrees(n % 4 * 90));
    page.drawText('Page ' + n);
  }
  change?.(doc);
  return new File([new Uint8Array(await doc.save())], 'sample.pdf', { type: 'application/pdf' });
}

async function pageOrder(data: ArrayBuffer) {
  const doc = await PDFDocument.load(data);
  return doc.getPages().map(p => [p.getWidth() - 200, p.getRotation().angle]);
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('page exports', () => {
  it('reopens an ordered subset with the correct original rotations and leaves the source intact', async () => {
    const file = await sample();
    expect(await inspectForExport(file, 'organize')).toBe(3);
    const result = await executePdfJob({ kind: 'organize', file, indices: [2, 0] }, vi.fn());
    expect(result.pages).toBe(2);
    expect(result.blob.type).toBe('application/pdf');
    expect(await pageOrder(await result.blob.arrayBuffer())).toEqual([[3, 270], [1, 90]]);
    expect(await pageOrder(await file.arrayBuffer())).toEqual([[1, 90], [2, 180], [3, 270]]);
    for (const indices of [[], [1, 1], [-1], [0.5], [3]]) {
      await expect(executePdfJob({ kind: 'organize', file, indices }, vi.fn())).rejects.toThrow('Keep at least one page');
    }
  });

  it('creates a CRC-valid ZIP with a numbered one-page PDF per original page', async () => {
    const result = await executePdfJob({ kind: 'splitZip', file: await sample() }, vi.fn());
    expect(result.pages).toBe(3);
    expect(result.blob.type).toBe('application/zip');
    const zip = await JSZip.loadAsync(await result.blob.arrayBuffer(), { checkCRC32: true });
    expect(Object.keys(zip.files)).toEqual(['page-01.pdf', 'page-02.pdf', 'page-03.pdf']);
    for (const [index, entry] of Object.values(zip.files).entries()) {
      expect(await pageOrder(await entry.async('arraybuffer'))).toEqual([[index + 1, (index + 1) * 90]]);
    }
  });

  it.each(['organize', 'splitZip'] as const)('blocks signature markers on selection and again inside %s', async kind => {
    for (const file of [
      await sample(2, doc => doc.catalog.set(PDFName.of('Perms'), doc.context.obj({}))),
      await sample(2, doc => doc.context.register(doc.context.obj({ Type: 'Sig', ByteRange: [0, 20, 40, 24] }))),
    ]) {
      await expect(inspectForExport(file, kind)).rejects.toThrow(signatureWarning);
      await expect(executePdfJob({ kind, file, indices: [0] }, vi.fn())).rejects.toThrow(signatureWarning);
    }
    expect(pageExportError(new Error(signatureWarning))).toBe(signatureWarning);
    expect(pageExportError(new Error('internal stack details'))).toBeNull();
  });

  it('rejects unreadable input, oversize files and excessive page counts before exporting', async () => {
    await expect(inspectForExport(new Blob(['bad']), 'organize')).rejects.toThrow(PDF_UNREADABLE_MESSAGE);
    const large = { size: PAGE_EXPORT_LIMITS.inputBytes + 1 } as Blob;
    await expect(inspectForExport(large, 'splitZip')).rejects.toThrow('20 MB');
    await expect(inspectForExport(await sample(1), 'splitZip')).rejects.toThrow('2 to 25');
    await expect(inspectForExport(await sample(26), 'splitZip')).rejects.toThrow('2 to 25');
    await expect(inspectForExport(await sample(101), 'organize')).rejects.toThrow('100 pages');
  });

  it('withholds linked hidden pages and enforces the total byte budget across parts', async () => {
    const file = await sample(2, doc => {
      doc.getPage(0).node.set(PDFName.of('RelatedPage'), doc.getPage(1).ref);
    });
    await expect(executePdfJob({ kind: 'organize', file, indices: [0] }, vi.fn())).rejects.toThrow('could not be verified');
    const ordinary = await sample(3);
    const one = await executePdfJob({ kind: 'organize', file: ordinary, indices: [0] }, vi.fn());
    const limit = PAGE_EXPORT_LIMITS.outputBytes;
    try {
      Object.assign(PAGE_EXPORT_LIMITS, { outputBytes: one.blob.size + 100 });
      await expect(executePdfJob({ kind: 'splitZip', file: ordinary }, vi.fn())).rejects.toThrow('40 MB');
    } finally {
      Object.assign(PAGE_EXPORT_LIMITS, { outputBytes: limit });
    }
  });
});

class FakeWorker {
  onerror!: () => void;
  onmessage!: (event: { data: JobMessage }) => void;
  terminate = vi.fn();
  postMessage = vi.fn();
}

describe('page export worker startup', () => {
  it('reports first-export offline module failure, retains the file for explicit retry, and never replays a crash', async () => {
    const job = { kind: 'splitZip' as const, file: await sample() };
    const jobs: FakeWorker[] = [];
    vi.stubGlobal('Worker', class extends FakeWorker { constructor() { super(); jobs.push(this); } });
    const attempt = () => runPdfJob(job, new AbortController().signal, vi.fn());
    const first = attempt();
    jobs[0].onerror();
    await expect(first).rejects.toThrow(workerUnavailable);
    expect(pageExportError(new Error(workerUnavailable))).toContain('Reconnect');
    expect(jobs).toHaveLength(1);
    expect(jobs[0].terminate).toHaveBeenCalledOnce();
    const retry = attempt();
    expect(jobs[1].postMessage).toHaveBeenCalledWith(job);
    jobs[1].onmessage({ data: { result: await executePdfJob(job, vi.fn()) } });
    expect((await retry).pages).toBe(3);
    const crash = attempt();
    jobs[2].onmessage({ data: { progress: 'Checking the original PDF.' } });
    jobs[2].onerror();
    await expect(crash).rejects.toThrow(workerStopped);
    expect(jobs).toHaveLength(3);
  });

  it('handles unavailable workers, stalled startup and cancellation without a partial result', async () => {
    const job = { kind: 'organize' as const, file: await sample(), indices: [2, 0] };
    const controller = new AbortController();
    const attempt = () => runPdfJob(job, controller.signal, vi.fn());
    vi.stubGlobal('Worker', undefined);
    await expect(attempt()).rejects.toThrow(workerUnavailable);
    vi.useFakeTimers();
    const jobs: FakeWorker[] = [];
    vi.stubGlobal('Worker', class extends FakeWorker { constructor() { super(); jobs.push(this); } });
    const stalled = attempt();
    vi.advanceTimersByTime(20_000);
    await expect(stalled).rejects.toThrow(workerUnavailable);
    const cancelled = attempt();
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
    expect(vi.getTimerCount()).toBe(0);
    for (const worker of jobs) expect(worker.terminate).toHaveBeenCalledOnce();
  });
});
