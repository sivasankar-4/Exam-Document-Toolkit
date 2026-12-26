// @vitest-environment jsdom
import { PDFDocument } from 'pdf-lib';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureBlobArrayBuffer } from './pdfTestBlob';
import PdfTools from './PdfTools';

let container: HTMLDivElement;
let root: Root;
const limitInput = () => container.querySelector<HTMLInputElement>('#pdf-inspect-max-size-kb')!;
const overall = () => container.querySelector('h3 + [aria-label]')?.getAttribute('aria-label');

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  ensureBlobArrayBuffer();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => root.render(<PdfTools />));
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function setLimit(value: string) {
  const field = limitInput();
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function pick(size: number, name = 'test.pdf', contentSize = 0) {
  const doc = await PDFDocument.create();
  const page = doc.addPage();
  if (contentSize) {
    const stream = doc.context.stream(' '.repeat(contentSize));
    page.node.addContentStream(doc.context.register(stream));
  }
  const bytes = await doc.save();
  // Trailing whitespace gives a readable PDF an exact boundary size.
  const file = new File([bytes.buffer as ArrayBuffer, ' '.repeat(size - bytes.length)], name, { type: 'application/pdf' });
  const picker = container.querySelector<HTMLInputElement>('#pdf-inspect-file')!;
  Object.defineProperty(picker, 'files', { configurable: true, value: [file] });
  await act(async () => {
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

async function waitForStatus(status: string) {
  // Give React a chance to commit after each asynchronous file read.
  for (let i = 0; !overall() && i < 50; i++) {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 40)); });
  }
  expect(overall()).toBe('Status: ' + status);
}

describe('PDF maximum in decimal KB', () => {
  it('opts into scan compression explicitly and keeps the original for unsupported pages', async () => {
    await setLimit('1');
    await pick(3000);
    await waitForStatus('FAIL');
    const button = (name: string) => [...container.querySelectorAll('button')].find(b => b.textContent === name)!;
    await act(async () => button('Try compression with this limit').click());
    const modes = container.querySelectorAll<HTMLInputElement>('input[name="compression"]');
    expect(modes[0].checked).toBe(true);
    await act(async () => modes[1].click());
    expect(button('Save original PDF')).toBeTruthy();
    await act(async () => button('Compress PDF').click());
    await vi.waitFor(async () => {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
      expect(container.textContent).toContain('one simple RGB JPEG');
    });
    expect(container.textContent).toContain('Still above your 1 KB limit');
    expect(container.textContent).not.toContain('Download compressed.pdf');
    await act(async () => modes[0].click());
    expect(container.textContent).not.toContain('Still above');
    expect(limitInput().value).toBe('1');
  });
  it.each(['0', '-1'])('rejects %s without a misleading pass, then rechecks the selected file', async (value) => {
    await setLimit(value);
    await pick(2000);
    expect(limitInput().getAttribute('aria-invalid')).toBe('true');
    expect(container.querySelector('[role="alert"]')?.textContent).toMatch(/greater than 0/i);
    expect(container.textContent).not.toContain('PASS');
    await setLimit('2');
    await waitForStatus('PASS');
    await setLimit(value);
    expect(container.textContent).not.toContain('PASS');
  });

  it.each([
    ['', 2001, 'PASS'], ['2', 1999, 'PASS'], ['2', 2000, 'PASS'],
    ['2', 2001, 'FAIL'], ['1.001', 1001, 'PASS'], ['1.001', 1002, 'FAIL'],
  ] as const)('checks a %s KB limit against %i bytes', async (value, bytes, status) => {
    await setLimit(value);
    await pick(bytes);
    await waitForStatus(status);
    const sizeRow = [...container.querySelectorAll('li')].find((row) => row.textContent?.includes('File size'));
    expect(sizeRow?.textContent).toContain(value ? status : 'No size limit entered');
  });

  it('does not let a pending recheck replace a newer file or restore a stale PASS', async () => {
    await pick(1000);
    await waitForStatus('PASS');
    await setLimit('2');
    await pick(3000, 'replacement.pdf');
    await waitForStatus('FAIL');
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 500)); });
    expect(container.textContent).toContain('Selected: replacement.pdf');
    expect(overall()).toBe('Status: FAIL');
  });

  async function compressSelected() {
    const click = async (label: string) => {
      const button = [...container.querySelectorAll('button')].find((item) => item.textContent === label)!;
      await act(async () => { button.click(); });
    };
    await click('Compress');
    await click('Compress PDF');
  }

  it('keeps the checked limit, labels a marginal saving and invalidates it on a limit edit', async () => {
    await setLimit('300');
    // A large content stream survives the lossless re-save. Trailing whitespace does not.
    await pick(411600, 'scan.pdf', 410450);
    await waitForStatus('FAIL');
    const action = (name: string) => [...container.querySelectorAll('button')].find(b => b.textContent === name)!;
    await act(async () => action('Try compression with this limit').click());
    expect(limitInput().value).toBe('300');
    await act(async () => action('Compress PDF').click());
    await vi.waitFor(async () => {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
      expect(container.textContent).toContain('Still above your 300 KB limit');
    });
    expect(container.textContent).toContain('less than 1%');
    expect(container.textContent).toMatch(/11[01],\d{3} more bytes/);
    expect(container.textContent).toContain('over limit');
    await setLimit('0');
    expect(container.textContent).not.toContain('Download compressed.pdf');
    expect(action('Compress PDF').disabled).toBe(true);
    await setLimit('412');
    await act(async () => action('Check a PDF').click());
    await waitForStatus('PASS');
  });

  it.each([1999, 2000, 2001])('uses exact bytes for download and limit advice after a 2000-byte PDF becomes %i bytes', async (size) => {
    await setLimit('1');
    await pick(2000);
    await waitForStatus('FAIL');
    const doc = await PDFDocument.create();
    doc.addPage();
    const bytes = await doc.save();
    const output = new Uint8Array(size).fill(32);
    output.set(bytes);
    const save = vi.spyOn(PDFDocument.prototype, 'save').mockResolvedValue(output);
    try {
      await compressSelected();
      await vi.waitFor(async () => {
        await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
        expect(container.textContent).toContain('Still above your 1 KB limit');
      });
      expect(container.textContent?.includes('Download compressed.pdf')).toBe(size < 2000);
      expect(container.textContent).toContain(size < 2000 ? 'less than 1%' : 'did not get smaller');
      expect(container.textContent).not.toContain('by 0%');
    } finally {
      save.mockRestore();
    }
  });

  it('warns when a real re-save shrinks a PDF but still exceeds the checked limit', async () => {
    await setLimit('100');
    await pick(153500, 'scan.pdf', 121000);
    await waitForStatus('FAIL');
    expect(container.textContent).toMatch(/best effort/i);
    expect(container.textContent).not.toContain('compresses to the allowed range');
    await compressSelected();
    for (let i = 0; !container.textContent?.includes('Download compressed.pdf') && i < 50; i++) {
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 40)); });
    }
    expect(container.textContent).toContain('Download compressed.pdf');
    expect(container.textContent).toContain('Still above your 100 KB limit');
    expect(container.textContent).toMatch(/recheck/i);
    expect(container.textContent).not.toContain('PASS');
  });
});
