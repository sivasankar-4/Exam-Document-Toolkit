// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import PdfTools from './PdfTools';
import * as pdf from '../processing/pdf';
import type { JobMessage } from '../processing/pdfJob';

const jobs: FakeWorker[] = [];
class FakeWorker {
  constructor() { jobs.push(this); }
  postMessage = vi.fn();
  terminate = vi.fn();
  onmessage!: (event: { data: JobMessage }) => void;
  send(data: JobMessage) { this.onmessage({ data }); }
}
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
const button = (text: string) => [...host.querySelectorAll('button')].find(b => b.textContent === text)!;
const click = async (text: string) => { await act(async () => button(text).click()); };
const pick = async () => {
  const input = host.querySelector<HTMLInputElement>('#pdf-images-files')!;
  Object.defineProperty(input, 'files', { configurable: true, value: [new File(['a'], 'a.jpg'), new File(['b'], 'b.jpg')] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
};
const result = { blob: new Blob(['pdf']), pages: 2 };

beforeEach(async () => {
  jobs.length = 0;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('Worker', FakeWorker);
  vi.spyOn(pdf, 'isReadableImage').mockResolvedValue(true);
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root.render(<PdfTools />));
  await click('Images to PDF');
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('terminates cancelled work, ignores late messages and permits a clean retry', async () => {
  await pick();
  await click('Create PDF');
  expect(document.activeElement).toBe(button('Cancel'));
  await act(async () => jobs[0].send({ progress: 'Preparing page 1 of 2' }));
  expect(host.textContent).toContain('Preparing page 1 of 2');
  await click('Cancel');
  expect(document.activeElement).toBe(button('Create PDF'));
  expect(jobs[0].terminate).toHaveBeenCalledOnce();
  expect(host.textContent).toContain('Cancelled');
  await click('Create PDF');
  await act(async () => jobs[0].send({ result }));
  expect(host.textContent).not.toContain('Download images-combined');
  await act(async () => jobs[1].send({ result }));
  expect(jobs[1].terminate).toHaveBeenCalledOnce();
  expect(host.textContent).toContain('Download images-combined');
  expect(document.activeElement?.textContent).toContain('Download images-combined');
  expect(host.querySelector('[role="status"][aria-atomic="true"]:not(.sr-only)')?.textContent)
    .toContain('Created a 2-page PDF');
});

it('announces replacements and supports bounded preview navigation from the keyboard', async () => {
  await pick();
  const input = host.querySelector<HTMLInputElement>('#replace-1')!;
  Object.defineProperty(input, 'files', { value: [new File(['c'], 'replacement.jpg')] });
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  expect(host.textContent).toContain('Page 1 replaced with replacement.jpg');
  const dialog = host.querySelector('dialog')!;
  dialog.showModal = () => { dialog.open = true; };
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"]')!.click());
  const key = async (key: string) => {
    await act(async () => dialog.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));
  };
  await key('ArrowRight');
  await key('ArrowRight');
  expect(dialog.querySelector('[aria-live]')?.textContent).toContain('Page 2 of 2, b.jpg');
  expect(button('Next').getAttribute('aria-disabled')).toBe('true');
  await key('ArrowLeft');
  expect(dialog.querySelector('[aria-live]')?.textContent).toContain('Page 1 of 2, replacement.jpg');
});

it('releases failed workers and exposes an error without an invalid download', async () => {
  await pick();
  await click('Create PDF');
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  await act(async () => jobs[0].send({ error: 'This PDF could not be opened.' }));
  expect(error).toHaveBeenCalledOnce();
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('could not be opened');
  expect(jobs[0].terminate).toHaveBeenCalledOnce();
  expect(host.textContent).not.toContain('Download images-combined');
  expect(button('Create PDF').disabled).toBe(false);
});

it.each(['Rotate 90°', 'Move down', 'Remove', 'Merge PDFs'])('stops active export on %s', async edit => {
  await pick();
  await click('Create PDF');
  await click(edit);
  expect(jobs[0].terminate).toHaveBeenCalledOnce();
  await act(async () => jobs[0].send({ result }));
  expect(host.textContent).not.toContain('Download images-combined');
});

it('cancels pending validation before the next file and never appends the abandoned selection', async () => {
  let finish!: (ok: boolean) => void;
  vi.mocked(pdf.isReadableImage).mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  await pick();
  await click('Cancel');
  await act(async () => finish(true));
  expect(pdf.isReadableImage).toHaveBeenCalledOnce();
  expect(host.querySelectorAll('ol[aria-label="PDF pages"] li')).toHaveLength(0);
  await pick();
  expect(host.querySelectorAll('ol[aria-label="PDF pages"] li')).toHaveLength(2);
});
