// @vitest-environment jsdom
/**
 * Individual & ZIP download regression tests (Phase 2 Prompt 6).
 * Download handoff is captured at the anchor/object-URL boundary;
 * this does not verify a real browser download.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import JSZip from 'jszip';
import { profileEntryForSlug } from '../modelB/profiles';
import ExamProfilePage from './ExamProfilePage';

let container: HTMLDivElement;
let root: Root | undefined;
let downloads: Array<{ name: string; blob: Blob }> = [];
let revoked: string[] = [];

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  if (typeof Blob.prototype.arrayBuffer !== 'function') {
    Blob.prototype.arrayBuffer = function arrayBuffer(this: Blob) {
      return new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(this);
      });
    };
  }
  vi.stubGlobal('createImageBitmap', async () => ({ width: 413, height: 531, close() {} }));
  downloads = [];
  revoked = [];
  const blobs = new Map<string, Blob>();
  let counter = 0;
  URL.createObjectURL = vi.fn((blob: Blob) => {
    counter += 1;
    const url = `blob:capture-${counter}`;
    blobs.set(url, blob);
    return url;
  });
  URL.revokeObjectURL = vi.fn((url: string) => { revoked.push(url); });
  HTMLAnchorElement.prototype.click = function click(this: HTMLAnchorElement) {
    const blob = blobs.get(this.href);
    if (blob) downloads.push({ name: this.download, blob });
  };
  container = document.createElement('div');
  document.body.append(container);
});
afterEach(async () => {
  const current = root;
  root = undefined;
  if (current) await act(async () => current.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function renderJee() {
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => {
    pageRoot.render(
      <MemoryRouter>
        <ExamProfilePage entry={profileEntryForSlug('jee-main')!} />
      </MemoryRouter>,
    );
  });
  await act(async () => { await Promise.resolve(); });
}
function cardFor(label: string): HTMLElement {
  return [...container.querySelectorAll('article')]
    .find((c) => c.textContent?.includes(label)) as HTMLElement;
}
async function chooseFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 60));
    for (let i = 0; i < 100 && container.textContent?.includes('Checking your file…'); i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}
function jpegFile(name: string, bytes: number): File {
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, 0xff, 0xe0]);
  return new File([data], name, { type: 'image/jpeg' });
}

describe('individual downloads', () => {
  it('preserves exact bytes, uses safe predictable name, revokes object URL', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await renderJee();
      const photo = cardFor('passport-size photograph');
      const original = jpegFile('My Photo (final) v2!!.jpeg', 50_000);
      await chooseFile(photo.querySelector('input[type="file"]')!, original);
      const button = [...photo.querySelectorAll('button')]
        .find((b) => b.textContent?.startsWith('Download'))!;
      await act(async () => { button.click(); });
      expect(downloads).toHaveLength(1);
      expect(downloads[0].name).toBe('jee-main-photo.jpg');
      const bytes = new Uint8Array(await downloads[0].blob.arrayBuffer());
      const originalBytes = new Uint8Array(await original.arrayBuffer());
      expect(bytes).toEqual(originalBytes);
      await act(async () => { vi.advanceTimersByTime(5000); });
      expect(revoked.length).toBeGreaterThan(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('announces individual download start via role=status', async () => {
    await renderJee();
    const photo = cardFor('passport-size photograph');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('photo.jpg', 50_000));
    const button = [...photo.querySelectorAll('button')]
      .find((b) => b.textContent?.startsWith('Download'))!;
    await act(async () => { button.click(); });
    await vi.waitFor(() => {
      const status = [...container.querySelectorAll('[role="status"]')]
        .find((el) => el.textContent?.includes('download started'));
      expect(status).toBeTruthy();
      expect(status!.textContent).toContain('passport-size photograph');
      expect(status!.textContent).toContain('download started. Check your downloads folder.');
    }, { timeout: 5000, interval: 10 });
  });

  it('JPEG bytes named .pdf download as .jpg with bytes unchanged', async () => {
    await renderJee();
    const photo = cardFor('passport-size photograph');
    const original = jpegFile('scan.pdf', 50_000);
    await chooseFile(photo.querySelector('input[type="file"]')!, original);
    const button = [...photo.querySelectorAll('button')]
      .find((b) => b.textContent?.startsWith('Download'))!;
    await act(async () => { button.click(); await new Promise((r) => setTimeout(r, 30)); });
    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toBe('jee-main-photo.jpg');
    expect(new Uint8Array(await downloads[0].blob.arrayBuffer()))
      .toEqual(new Uint8Array(await original.arrayBuffer()));
  });

  it('PDF bytes named .jpg download as .pdf with bytes unchanged', async () => {
    await renderJee();
    const photo = cardFor('passport-size photograph');
    const data = new Uint8Array(30_000);
    data.set([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
    const original = new File([data], 'photo.jpg', { type: 'image/jpeg' });
    await chooseFile(photo.querySelector('input[type="file"]')!, original);
    const button = [...photo.querySelectorAll('button')]
      .find((b) => b.textContent?.startsWith('Download'))!;
    await act(async () => { button.click(); await new Promise((r) => setTimeout(r, 30)); });
    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toBe('jee-main-photo.pdf');
    expect(new Uint8Array(await downloads[0].blob.arrayBuffer()))
      .toEqual(new Uint8Array(await original.arrayBuffer()));
  });

  it('unknown format gets no invented or unsafe extension', async () => {
    await renderJee();
    const photo = cardFor('passport-size photograph');
    const original = new File(['not a document at all'], 'evil.exe', { type: 'application/octet-stream' });
    await chooseFile(photo.querySelector('input[type="file"]')!, original);
    const button = [...photo.querySelectorAll('button')]
      .find((b) => b.textContent?.startsWith('Download'))!;
    await act(async () => { button.click(); await new Promise((r) => setTimeout(r, 30)); });
    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toBe('jee-main-photo');
  });
});

describe('ZIP download from the exam page', () => {
  it('contains only the ready document; unconfirmed documents are excluded', async () => {
    await renderJee();
    const photo = cardFor('passport-size photograph');
    const signature = cardFor('Scanned signature');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('photo.jpg', 50_000));
    await chooseFile(signature.querySelector('input[type="file"]')!, jpegFile('sign.jpg', 15_000));
    // Confirm only the photo; signature stays unconfirmed and out of ZIP.
    const box = photo.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    const zipButton = [...container.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('ready documents'))!;
    expect(zipButton.textContent).toContain('1 ready documents');
    await act(async () => {
      zipButton.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    const zipDownload = downloads.find((d) => d.name.endsWith('.zip'));
    expect(zipDownload).toBeTruthy();
    expect(zipDownload!.name).toBe('jee-main-documents.zip');
    const zip = await JSZip.loadAsync(await zipDownload!.blob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['jee-main-photo.jpg']);
    const extracted = await zip.file('jee-main-photo.jpg')!.async('uint8array');
    expect(extracted.length).toBe(50_000);
    expect([...extracted.slice(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe0]);
  });
});
