// @vitest-environment jsdom
/**
 * Individual & ZIP download regression tests (Phase 2 Prompt 6).
 * Download handoff is captured at the anchor/object-URL boundary;
 * this does not verify a real browser download.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { createMemoryDraftStore } from '../drafts/drafts';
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
async function confirm(card: HTMLElement) {
  const box = card.querySelector('input[type="checkbox"]') as HTMLInputElement;
  await act(async () => { box.click(); });
}
function downloadButton(card: HTMLElement) {
  return [...card.querySelectorAll('button')]
    .find((b) => b.textContent?.startsWith('Download'));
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
      // No Download until checks pass AND the confirmation is ticked.
      expect(downloadButton(photo)).toBeUndefined();
      await confirm(photo);
      const button = downloadButton(photo)!;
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
    await confirm(photo);
    const button = downloadButton(photo)!;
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
    await confirm(photo);
    const button = downloadButton(photo)!;
    await act(async () => { button.click(); await new Promise((r) => setTimeout(r, 30)); });
    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toBe('jee-main-photo.jpg');
    expect(new Uint8Array(await downloads[0].blob.arrayBuffer()))
      .toEqual(new Uint8Array(await original.arrayBuffer()));
  });

  it('PDF bytes in the photo slot get no Download button (not ready)', async () => {
    await renderJee();
    const photo = cardFor('passport-size photograph');
    const data = new Uint8Array(30_000);
    data.set([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
    const original = new File([data], 'photo.jpg', { type: 'image/jpeg' });
    await chooseFile(photo.querySelector('input[type="file"]')!, original);
    expect(downloadButton(photo)).toBeUndefined();
    expect(downloads).toHaveLength(0);
  });

  it('unknown format gets no Download button (not ready)', async () => {
    await renderJee();
    const photo = cardFor('passport-size photograph');
    const original = new File(['not a document at all'], 'evil.exe', { type: 'application/octet-stream' });
    await chooseFile(photo.querySelector('input[type="file"]')!, original);
    expect(downloadButton(photo)).toBeUndefined();
    expect(downloads).toHaveLength(0);
  });
});

describe('Sticky download from the exam page', () => {
  it('keeps the mobile JEE photo rules in the source disclosure and the actions beside their controls', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    await renderJee();
    const card = cardFor('passport-size photograph');
    const details = card.querySelector('details')!;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')?.textContent).toBe('Photo upload rules');
    const signature = cardFor('Scanned signature');
    expect(signature.querySelector('summary')?.textContent).toBe('Signature upload rules');
    expect(signature.querySelector('details')?.textContent).toContain('Choose a clear, legible scan of your signature.');
    expect(cardFor('Class 10 or equivalent').querySelector('summary')?.textContent).toBe('Class 10 file upload rules');
    expect(details.textContent).toContain('Use a recent colour photograph with a white background.');
    expect(details.textContent).toContain('Ensure your face fills 80% of the image, with ears visible and no mask.');
    expect(details.querySelector('a[href^="https://"]')).toBeTruthy();
    const copy = card.cloneNode(true) as HTMLElement;
    copy.querySelector('details')!.remove();
    expect(copy.textContent).not.toMatch(/80%|white background/);
    expect(copy.querySelector('dl')?.textContent).toMatch(/JPG\/JPEG.*10.*200 KB/);
    const input = card.querySelector<HTMLInputElement>('input[type=file]')!;
    const resize = input.parentElement!.querySelector('a.btn-secondary')!;
    expect(resize.textContent).toContain('Resize');
    expect(resize.getAttribute('href')).toContain('/tools/photo?preset=jee-main');
    const bar = container.querySelector<HTMLButtonElement>('.exam-actions button')!;
    expect(bar.textContent).toBe('Download files');
    expect(bar.getAttribute('aria-label')).toBe('Download files, no documents ready');
    expect(bar.disabled).toBe(true);
    await chooseFile(input, jpegFile('photo.jpg', 40_000));
    const remove = [...card.querySelectorAll('button')].find(b => b.textContent === 'Remove file')!;
    expect(remove.classList.contains('btn-secondary')).toBe(true);
    expect(card.textContent).not.toContain('Tick the confirmation below');
    expect(card.querySelector('.zip-attention')).toBeTruthy();
    expect(downloadButton(card)).toBeUndefined();
    expect(bar.disabled).toBe(true);
    await confirm(card);
    expect(card.querySelector('p[role=status]')?.textContent).toBe('Ready to download');
    expect(card.textContent).not.toContain('Portal acceptance');
    expect(input.parentElement!.querySelector('a')).toBe(resize);
    expect(downloadButton(card)?.parentElement).toBe(remove.parentElement);
    expect(bar.disabled).toBe(false);
    expect(bar.textContent).toBe('Download JPG');
    expect(bar.getAttribute('aria-label')).toBe('Download JPG, 1 ready document');
    await confirm(card);
    expect(downloadButton(card)).toBeUndefined();
    expect(bar.disabled).toBe(true);
    expect(bar.textContent).toBe('Download files');
    await act(async () => { remove.click(); });
    expect(card.querySelector('input[type=checkbox]')).toBeNull();
    expect(input.parentElement!.querySelector('a')).toBe(resize);
  });

  it('rejects damaged and under-minimum JEE PDFs on mobile before downloading a valid replacement', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    await renderJee();
    const card = cardFor('Class 10 or equivalent');
    const input = card.querySelector<HTMLInputElement>('input[type=file]')!;
    const bar = container.querySelector<HTMLButtonElement>('.sticky button')!;
    const bad = new File(['invalid'.repeat(10000)], 'invalid.pdf', { type: 'application/pdf' });
    await chooseFile(input, bad);
    expect(card.textContent).toContain('excluded from downloads');
    expect(bar.disabled).toBe(true);
    expect(downloadButton(card)).toBeUndefined();

    const pdf = await PDFDocument.create();
    pdf.addPage();
    const bytes = new Uint8Array(await pdf.save());
    const small = new File([bytes, ' '.repeat(40_000 - bytes.length)], 'small.pdf', { type: 'application/pdf' });
    await chooseFile(input, small);
    expect(bar.disabled).toBe(true);
    expect(downloadButton(card)).toBeUndefined();
    expect(card.querySelector<HTMLInputElement>('input[type=checkbox]')?.disabled).toBe(true);
    expect(card.querySelector('p.text-danger')?.textContent).toContain('minimum size');
    const file = new File([bytes, ' '.repeat(60000)], 'school.pdf', { type: 'application/pdf' });
    await chooseFile(input, file);
    await confirm(card);
    expect(card.textContent).toContain('Ready to download');
    expect(container.textContent?.match(/Portal acceptance is not guaranteed\./g)).toHaveLength(1);
    expect([...container.querySelectorAll('details')].some(el => el.textContent?.includes('Portal acceptance'))).toBe(true);
    expect(downloadButton(card)?.textContent).toBe('Download Class 10 file');
    expect(bar.textContent).toBe('Download PDF');
    expect(bar.getAttribute('aria-label')).toBe('Download PDF, 1 ready document');
    await act(async () => { bar.click(); });
    expect(downloads.map(d => d.name)).toEqual(['jee-main-class10-evidence.pdf']);
    expect(downloads[0].blob).toBe(file);
  });

  it('counts only ready files in the mobile ZIP label and distinguishes all required uploads', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    await renderJee();
    const bar = container.querySelector<HTMLButtonElement>('.exam-actions button')!;
    for (const label of ['passport-size photograph', 'Scanned signature']) {
      const card = cardFor(label);
      await chooseFile(card.querySelector('input[type=file]')!, jpegFile('test.jpg', 40_000));
      await confirm(card);
    }
    const school = cardFor('Class 10 or equivalent');
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const bytes = new Uint8Array(await pdf.save());
    const file = new File([bytes, ' '.repeat(60_000)], 'school.pdf', { type: 'application/pdf' });
    await chooseFile(school.querySelector('input[type=file]')!, file);
    expect(bar.textContent).toBe('Download ZIP (2)');
    expect(bar.getAttribute('aria-label')).toBe('Download ZIP (2), ready documents only');
    await act(async () => { bar.click(); await vi.waitFor(() => expect(downloads).toHaveLength(1)); });
    const zip = await JSZip.loadAsync(await downloads[0].blob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['jee-main-photo.jpg', 'jee-main-signature.jpg']);
    await confirm(school);
    expect(bar.textContent).toBe('Download ZIP (all 3)');
    expect(bar.getAttribute('aria-label')).toBe('Download ZIP (all 3), all required documents ready');
  });

  it('downloads the UPSC CDS ZIP in place, preserving unsaved files and real navigation warnings', async () => {
    // Like the navigation suite, avoid mixing jsdom AbortSignal with Node Request.
    vi.stubGlobal('Request', class {
      method = 'GET';
      headers = new Headers();
      constructor(public url: string) {}
    });
    const store = createMemoryDraftStore();
    const exam = '/exams/upsc-cds';
    const router = createMemoryRouter([
      { path: exam, element: <ExamProfilePage entry={profileEntryForSlug('upsc-cds')!} store={store} /> },
      { path: '/tools', element: <p>Tools</p> },
      { path: '/thank-you', element: <p>Download summary</p> },
    ], { initialEntries: [exam] });
    const pageRoot = createRoot(container);
    root = pageRoot;
    await act(async () => { pageRoot.render(<RouterProvider router={router} />); });
    for (const [label, name] of [['Photograph', 'photo.jpg'], ['Signature sheet', 'sheet.jpg']]) {
      const card = cardFor(label);
      await chooseFile(card.querySelector('input[type="file"]')!, jpegFile(name, 30_000));
      await confirm(card);
    }
    const button = (text: string) => [...container.querySelectorAll('button')].find((b) => b.textContent === text)!;
    const download = async (count: number) => {
      await act(async () => {
        button('Download all 2 documents (ZIP)').click();
        await vi.waitFor(() => expect(downloads).toHaveLength(count));
      });
    };
    await download(1);
    const zip = await JSZip.loadAsync(await downloads[0].blob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['upsc-cds-photo.jpg', 'upsc-cds-signature.jpg']);
    expect(router.state.location.pathname).toBe(exam);
    expect(container.querySelector('[role="alertdialog"]')).toBeNull();
    expect(container.textContent).not.toContain('ZIP download started');
    expect(container.textContent).not.toContain('Unsaved changes');
    expect(await store.get('upsc-cds')).toBeUndefined();
    await act(async () => { await router.navigate('/tools'); });
    expect(container.querySelector('[role="alertdialog"]')?.textContent).toContain('Leave without saving');
    await act(async () => { button('Stay').click(); });
    expect(container.querySelectorAll('article input:checked')).toHaveLength(2);
    expect(container.textContent).toContain('Selected: photo.jpg');
    expect(container.textContent).toContain('Selected: sheet.jpg');
    // Preserve the existing summary page once the applicant has explicitly saved.
    await act(async () => { button('Save Draft').click(); });
    await download(2);
    expect(router.state.location.pathname).toBe('/thank-you');
    expect(container.textContent).toContain('Download summary');
  });

  it('downloads one ready photo directly, then only the two confirmed files as a ZIP', async () => {
    await renderJee();
    const photo = cardFor('passport-size photograph');
    const signature = cardFor('Scanned signature');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('photo.jpg', 50_000));
    await chooseFile(signature.querySelector('input[type="file"]')!, jpegFile('sign.jpg', 15_000));
    // The unconfirmed signature must not trigger a ZIP.
    const box = photo.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    const zipButton = [...container.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('ready document'))!;
    expect(zipButton.textContent).toContain('1 ready document');
    await act(async () => {
      zipButton.click();
      await new Promise((resolve) => setTimeout(resolve, 100));
    });
    expect(downloadButton(photo)?.textContent).toBe('Download photo');
    expect(downloadButton(signature)).toBeUndefined();
    expect(downloads.map(d => d.name)).toEqual(['jee-main-photo.jpg']);
    expect(downloads[0].blob).toBe(photo.querySelector<HTMLInputElement>('input[type=file]')!.files![0]);
    await confirm(signature);
    expect(downloadButton(signature)?.textContent).toBe('Download signature');
    expect(zipButton.textContent).toBe('Download 2 ready documents (ZIP)');
    await act(async () => { zipButton.click(); await vi.waitFor(() => expect(downloads).toHaveLength(2)); });
    const zipDownload = downloads.find((d) => d.name.endsWith('.zip'));
    expect(zipDownload).toBeTruthy();
    expect(zipDownload!.name).toBe('jee-main-documents.zip');
    const zip = await JSZip.loadAsync(await zipDownload!.blob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['jee-main-photo.jpg', 'jee-main-signature.jpg']);
    const extracted = await zip.file('jee-main-photo.jpg')!.async('uint8array');
    expect(extracted.length).toBe(50_000);
    expect([...extracted.slice(0, 4)]).toEqual([0xff, 0xd8, 0xff, 0xe0]);
  });
});
