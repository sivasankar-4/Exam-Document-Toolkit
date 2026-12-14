// @vitest-environment jsdom
/**
 * Stale-outcome regressions (live-verified 2026-12-14): changing inputs
 * after a result/error must clear the old download, message and error;
 * changing Check-a-PDF maximum size must revalidate against the new limit.
 */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PdfTools from './PdfTools';
import {
  bestEffortCompress, extractPages, imagesToPdf, inspectPdf,
  isReadableImage, isReadablePdf, mergePdfs, rotatePages,
} from '../processing/pdf';
import { validateBlob } from '../validation/validate';

vi.mock('../processing/pdf', () => ({
  bestEffortCompress: vi.fn(),
  extractPages: vi.fn(),
  imagesToPdf: vi.fn(),
  inspectPdf: vi.fn(),
  isReadableImage: vi.fn(),
  isReadablePdf: vi.fn(),
  mergePdfs: vi.fn(),
  parsePageRange: vi.fn(() => [0]),
  rotatePages: vi.fn(),
}));

vi.mock('../validation/validate', () => ({
  validateBlob: vi.fn(async (_file: Blob, spec: { maxSizeBytes: number | null } | null) => ({
    overall: 'PASS',
    checks: [{
      name: 'File size', status: 'PASS',
      detail: spec ? `Limit ${spec.maxSizeBytes}` : 'No limit',
      mandatory: true, requirement: 'Size', actual: 'Size', expected: 'Size',
      action: 'No action needed.',
    }],
    detectedFormat: 'PDF', sizeBytes: 10, widthPx: null, heightPx: null, pdfPageCount: 3,
  })),
}));

const UNREADABLE = 'This PDF could not be opened. It may be damaged, empty, password-protected, or not a real PDF. Choose the original PDF file and try again.';
const pdfFile = (name: string) => new File(['%PDF-1.4'], name, { type: 'application/pdf' });

async function renderTools() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<PdfTools />));
  const flush = async (ms = 10) => {
    await act(async () => { await new Promise((r) => setTimeout(r, ms)); });
  };
  const openTab = async (name: string) => {
    const tab = [...container.querySelectorAll('button')]
      .find((b) => b.textContent?.includes(name))!;
    await act(async () => tab.click());
    await flush();
  };
  const pick = async (selector: string, files: File[]) => {
    const input = container.querySelector(selector) as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
    await flush();
  };
  const actionButton = (name: string) => [...container.querySelectorAll('button')]
    .filter((b) => b.textContent?.includes(name)).slice(-1)[0] as HTMLButtonElement;
  const clickAction = async (name: string) => {
    await act(async () => actionButton(name).click());
    await flush();
  };
  const remove = async (name: string) => {
    const btn = container.querySelector(`[aria-label="Remove ${name}"]`) as HTMLButtonElement;
    await act(async () => btn.click());
    await flush();
  };
  const setValue = async (selector: string, value: string) => {
    const input = container.querySelector(selector) as HTMLInputElement | HTMLSelectElement;
    const proto = input instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
    await act(async () => {
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flush();
  };
  const cleanup = async () => {
    await act(async () => root.unmount());
    container.remove();
  };
  return { container, openTab, pick, clickAction, remove, setValue, flush, cleanup };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(isReadablePdf).mockResolvedValue(true);
  vi.mocked(isReadableImage).mockResolvedValue(true);
  vi.mocked(inspectPdf).mockResolvedValue({ pageCount: 3, sizeBytes: 1234, title: null });
  vi.mocked(imagesToPdf).mockResolvedValue(new Blob(['x'], { type: 'application/pdf' }));
  vi.mocked(mergePdfs).mockResolvedValue(new Blob(['x'], { type: 'application/pdf' }));
  vi.mocked(extractPages).mockResolvedValue(new Blob(['x'], { type: 'application/pdf' }));
  vi.mocked(rotatePages).mockResolvedValue(new Blob(['x'], { type: 'application/pdf' }));
  vi.mocked(bestEffortCompress).mockResolvedValue({
    blob: new Blob(['x'], { type: 'application/pdf' }),
    note: 'Compressed.',
  });
});

describe('PdfTools stale outcomes (2026-12-14)', () => {
  it('Images to PDF: removing or adding an image clears the old download and message', async () => {
    const { container, openTab, pick, clickAction, remove, cleanup } = await renderTools();
    await openTab('Images to PDF');
    await pick('#pdf-images-files', [
      new File(['a'], 'one.jpg', { type: 'image/jpeg' }),
      new File(['b'], 'two.jpg', { type: 'image/jpeg' }),
    ]);
    await clickAction('Create PDF');
    expect(container.textContent).toContain('Download images-combined.pdf');
    expect(container.textContent).toContain('Created a 3-page PDF');

    await remove('two.jpg');
    expect(container.textContent).not.toContain('Download images-combined.pdf');
    expect(container.textContent).not.toContain('Created a 3-page PDF');

    await clickAction('Create PDF');
    expect(container.textContent).toContain('Download images-combined.pdf');
    await pick('#pdf-images-files', [new File(['c'], 'three.jpg', { type: 'image/jpeg' })]);
    expect(container.textContent).not.toContain('Download images-combined.pdf');
    expect(container.textContent).not.toContain('Created a 3-page PDF');
    await cleanup();
  });

  it('Merge: removing a PDF clears the old merged download', async () => {
    const { container, openTab, pick, clickAction, remove, cleanup } = await renderTools();
    await openTab('Merge PDFs');
    await pick('#pdf-merge-files', [pdfFile('a.pdf'), pdfFile('b.pdf')]);
    await clickAction('Merge PDFs');
    expect(container.textContent).toContain('Download merged.pdf');
    await remove('b.pdf');
    expect(container.textContent).not.toContain('Download merged.pdf');
    expect(container.textContent).not.toContain('Merged into one');
    await cleanup();
  });

  it('Split: picking a valid PDF after an error clears the error banner at once', async () => {
    vi.mocked(inspectPdf).mockImplementation(async (file: Blob) => {
      if ((file as File).name === 'bad.pdf') throw new Error(UNREADABLE);
      return { pageCount: 3, sizeBytes: 1234, title: null };
    });
    const { container, openTab, pick, clickAction, cleanup } = await renderTools();
    await openTab('Split / extract');
    await pick('#pdf-split-file', [pdfFile('bad.pdf')]);
    await clickAction('Extract pages');
    expect(container.textContent).toContain('could not be opened');

    await pick('#pdf-split-file', [pdfFile('good.pdf')]);
    expect(container.textContent).toContain('Selected: good.pdf');
    expect(container.textContent).not.toContain('could not be opened');
    await cleanup();
  });

  it('Split: changing the page range clears the old extracted download', async () => {
    const { container, openTab, pick, clickAction, setValue, cleanup } = await renderTools();
    await openTab('Split / extract');
    await pick('#pdf-split-file', [pdfFile('good.pdf')]);
    await clickAction('Extract pages');
    expect(container.textContent).toContain('Download extracted-pages.pdf');
    await setValue('#pdf-split-pages', '2');
    expect(container.textContent).not.toContain('Download extracted-pages.pdf');
    await cleanup();
  });

  it('Rotate: changing the angle clears the previous angle download', async () => {
    const { container, openTab, pick, clickAction, setValue, cleanup } = await renderTools();
    await openTab('Rotate');
    await pick('#pdf-rotate-file', [pdfFile('good.pdf')]);
    await clickAction('Rotate PDF');
    expect(container.textContent).toContain('Download rotated.pdf');
    expect(container.textContent).toContain('by 90°');

    await setValue('#pdf-rotate-angle', '180');
    expect(container.textContent).not.toContain('Download rotated.pdf');
    expect(container.textContent).not.toContain('by 90°');
    await cleanup();
  });

  it('Compress: picking another file clears the old result message and download', async () => {
    const { container, openTab, pick, clickAction, cleanup } = await renderTools();
    await openTab('Compress');
    await pick('#pdf-compress-file', [pdfFile('big.pdf')]);
    await clickAction('Compress (best effort)');
    expect(container.textContent).toContain('Download compressed.pdf');
    expect(container.textContent).toContain('Compressed.');

    await pick('#pdf-compress-file', [pdfFile('fake.pdf')]);
    expect(container.textContent).toContain('Selected: fake.pdf');
    expect(container.textContent).not.toContain('Download compressed.pdf');
    expect(container.textContent).not.toContain('Compressed.');
    await cleanup();
  });

  it('Check a PDF: changing maximum size clears the report and revalidates with the new limit', async () => {
    const { container, pick, setValue, flush, cleanup } = await renderTools();
    await pick('#pdf-inspect-file', [pdfFile('cert.pdf')]);
    expect(container.textContent).toContain('File size');
    expect(validateBlob).toHaveBeenLastCalledWith(expect.anything(), null);

    await setValue('#pdf-inspect-max-size-kb', '100');
    // Old report (computed with no limit) is gone immediately.
    expect(container.textContent).not.toContain('File size');

    await flush(600);
    expect(validateBlob).toHaveBeenLastCalledWith(
      expect.anything(),
      expect.objectContaining({ maxSizeBytes: 100_000 }),
    );
    expect(container.textContent).toContain('File size');
    await cleanup();
  });
});
