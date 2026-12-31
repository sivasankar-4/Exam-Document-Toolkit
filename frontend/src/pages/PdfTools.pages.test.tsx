// @vitest-environment jsdom
import JSZip from 'jszip';
import { PDFDocument, PDFName } from 'pdf-lib';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { executePdfJob, type JobMessage, type PdfJob } from '../processing/pdfJob';
import { workerStopped, workerUnavailable } from '../processing/pageExports';
import { signatureWarning } from '../processing/pdf';
import * as image from '../processing/image';
import { ensureBlobArrayBuffer } from './pdfTestBlob';
import PdfTools from './PdfTools';

// Exercise actual page copying/ZIP creation. Drive the worker boundary manually
// to cover startup failure, cancellation and late results deterministically.
let worker: TestWorker;
class TestWorker {
  job!: PdfJob;
  onmessage!: (event: { data: JobMessage }) => void;
  onerror!: () => void;
  terminate = vi.fn();
  postMessage(job: PdfJob) { this.job = job; worker = this; }
  async finish() {
    const result = await executePdfJob(this.job, () => {});
    this.onmessage({ data: { result } });
  }
}

let host: HTMLDivElement;
let root: Root;
const button = (name: string) => [...host.querySelectorAll('button')].find(b =>
  (b.getAttribute('aria-label') || b.textContent) === name)!;
async function click(name: string) {
  await act(async () => button(name).click());
}
const order = () => [...host.querySelectorAll('ol[aria-label="Output page order"] li span')].map(n => n.textContent);
const download = () => [...host.querySelectorAll('button')].find(b => b.textContent?.startsWith('Download'));
const error = () => host.querySelector('[role=alert]')?.textContent;

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('Worker', TestWorker);
  ensureBlobArrayBuffer();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<PdfTools />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function pick(signed = false, tooLarge = false) {
  const doc = await PDFDocument.create();
  for (const width of [200, 300, 400]) doc.addPage([width, 560]);
  if (signed) doc.catalog.set(PDFName.of('Perms'), doc.context.obj({}));
  const bytes = await doc.save();
  const file = new File([bytes.buffer as ArrayBuffer], 'original.pdf', { type: 'application/pdf', lastModified: 1 });
  if (tooLarge) Object.defineProperty(file, 'size', { value: 20_000_001 });
  const picker = host.querySelector<HTMLInputElement>('input[type=file]')!;
  Object.defineProperty(picker, 'files', { configurable: true, value: [file] });
  await act(async () => picker.dispatchEvent(new Event('change', { bubbles: true })));
  await checked();
}
async function checked() {
  for (let i = 0; i < 60 && !error() && !button('Create organized PDF') && !button('Create ZIP') && !button('Create A4 PDF'); i++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
  }
}

it('exports in the displayed order, retains one page, restores order and clears stale output', async () => {
  const save = vi.spyOn(image, 'downloadBlob').mockImplementation(() => {});
  await click('Organize');
  await pick();
  await click('Move page 3 up');
  expect(document.activeElement).toBe(button('Move page 3 up'));
  await click('Remove page 1');
  expect(order()).toEqual(['Page 3', 'Page 2']);
  expect(document.activeElement).toBe(button('Move page 3 up'));
  await click('Move page 3 up');
  await click('Create organized PDF');
  await act(async () => worker.finish());
  await act(async () => download()!.click());
  const [blob, name] = save.mock.calls[0];
  expect(name).toBe('organized.pdf');
  const output = await PDFDocument.load(await blob.arrayBuffer());
  expect(output.getPages().map(page => page.getWidth())).toEqual([400, 300]);
  await click('Remove page 3');
  expect(download()).toBeUndefined();
  expect(button('Remove page 2').disabled).toBe(true);
  await click('Restore all');
  expect(order()).toEqual(['Page 1', 'Page 2', 'Page 3']);
});

it('splits the complete original into one PDF per ZIP entry, independent of organized order', async () => {
  const save = vi.spyOn(image, 'downloadBlob').mockImplementation(() => {});
  await click('Organize');
  await pick();
  await click('Remove page 2');
  await click('Split to ZIP');
  await checked();
  await click('Create ZIP');
  await act(async () => worker.finish());
  await act(async () => download()!.click());
  const [blob, name] = save.mock.calls[0];
  expect(name).toBe('split-pages.zip');
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  expect(Object.keys(zip.files)).toEqual(['page-01.pdf', 'page-02.pdf', 'page-03.pdf']);
  await click('Organize');
  await checked();
  expect(order()).toEqual(['Page 1', 'Page 3']);
  expect(download()).toBeUndefined();
});

it.each(['Organize', 'Split to ZIP', 'Resize PDF to A4'])('blocks possible signatures and oversized replacements on %s', async tab => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await click(tab);
  await pick();
  await click(tab === 'Organize' ? 'Create organized PDF' : tab === 'Resize PDF to A4' ? 'Create A4 PDF' : 'Create ZIP');
  await act(async () => worker.finish());
  expect(download()).toBeDefined();
  await pick(true);
  expect(error()).toBe(signatureWarning);
  expect(download()).toBeUndefined();
  expect(button('Create organized PDF')).toBeUndefined();
  expect(button('Create ZIP')).toBeUndefined();
  expect(button('Create A4 PDF')).toBeUndefined();
  await pick(false, true);
  expect(error()).toContain('20 MB');
});

it('cancels an A4 job, ignores late completion and retries with the original pages', async () => {
  const save = vi.spyOn(image, 'downloadBlob').mockImplementation(() => {});
  await click('Resize PDF to A4');
  await pick();
  await click('Create A4 PDF');
  const abandoned = worker;
  await click('Cancel');
  expect(abandoned.terminate).toHaveBeenCalledOnce();
  await act(async () => abandoned.finish());
  expect(download()).toBeUndefined();
  await click('Create A4 PDF');
  await act(async () => worker.finish());
  await act(async () => download()!.click());
  const [blob, name] = save.mock.calls[0];
  expect(name).toBe('resized-a4.pdf');
  const output = await PDFDocument.load(await blob.arrayBuffer());
  expect(output.getPageCount()).toBe(3);
  expect(output.getPage(0).getSize()).toEqual({ width: 595.28, height: 841.89 });
  await click('Organize');
  await checked();
  expect(download()).toBeUndefined();
});

it('reports a failed first worker start and a later worker failure, then supports retry and cancellation', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await click('Organize');
  await pick();
  await click('Move page 1 down');
  await click('Create organized PDF');
  await act(async () => worker.onerror());
  expect(error()).toBe(workerUnavailable);
  expect(download()).toBeUndefined();
  await click('Create organized PDF');
  await act(async () => {
    worker.onmessage({ data: { progress: 'Copying pages' } });
    worker.onerror();
  });
  expect(error()).toBe(workerStopped);
  await click('Create organized PDF');
  await click('Cancel');
  expect(worker.terminate).toHaveBeenCalledOnce();
  await act(async () => worker.finish());
  expect(download()).toBeUndefined();
  expect(order()).toEqual(['Page 2', 'Page 1', 'Page 3']);
  await click('Create organized PDF');
  await act(async () => worker.finish());
  expect(download()).toBeDefined();
  expect(error()).toBeUndefined();
});
