// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import * as validation from '../validation/validate';
import { PDFDocument } from 'pdf-lib';
import { ensureBlobArrayBuffer } from './pdfTestBlob';
import PdfTools from './PdfTools';
import { inspectPdf, mergePdfs } from '../processing/pdf';

vi.mock('../processing/pdf', () => ({
  bestEffortCompress: vi.fn(),
  extractPages: vi.fn(),
  imagesToPdf: vi.fn(),
  inspectPdf: vi.fn(),
  isReadableImage: vi.fn(async () => true),
  isReadablePdf: vi.fn(async () => true),
  mergePdfs: vi.fn(),
  parsePageRange: vi.fn(() => [0]),
  rotatePages: vi.fn(),
}));

describe('PDF result exposure (Task 3 final)', () => {
  it('shows no Download button when output validation fails', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.mocked(mergePdfs).mockResolvedValue(new Blob(['x'], { type: 'application/pdf' }));
    vi.mocked(inspectPdf).mockRejectedValue(new Error('This PDF could not be opened.'));
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => root.render(<PdfTools />));
    const mergeTab = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes('Merge PDFs'));
    await act(async () => mergeTab?.click());
    const input = container.querySelector('#pdf-merge-files') as HTMLInputElement;
    const files = [new File(['a'], 'a.pdf'), new File(['b'], 'b.pdf')];
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
    const mergeBtn = [...container.querySelectorAll('button')].filter((b) => b.textContent?.includes('Merge PDFs')).slice(-1)[0];
    await act(async () => { mergeBtn?.click(); await Promise.resolve(); await Promise.resolve(); });
    expect(container.textContent).not.toContain('Download merged.pdf');
    expect(container.textContent).toContain('could not be opened');
    await act(async () => root.unmount());
    container.remove();
  });

  it('keeps the same PDF across tabs without re-upload (live QA 2026-12-12)', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    ensureBlobArrayBuffer();
    const { inspectPdf: realInspect } = await vi.importActual<typeof import('../processing/pdf')>('../processing/pdf');
    vi.mocked(inspectPdf).mockImplementation(realInspect);
    const doc = await PDFDocument.create();
    doc.addPage();
    doc.addPage();
    const bytes = await doc.save();
    const errors = vi.spyOn(console, 'error');
    // Observe the real validator without substituting a result. Keep the entire
    // file read and both resulting React updates inside a single act scope.
    const validate = vi.spyOn(validation, 'validateBlob');
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    const expectValid = () => {
      expect(container.querySelector('[role="alert"]')).toBeNull();
      expect(container.querySelector('h3 + [aria-label]')?.getAttribute('aria-label')).toBe('Status: PASS');
      expect(container.textContent).toContain('Pages: 2');
      expect(errors).not.toHaveBeenCalled();
    };
    try {
      await act(async () => root.render(<PdfTools />));
      // Check a PDF tab: choose the file once.
      const input = container.querySelector('#pdf-inspect-file') as HTMLInputElement;
      const file = new File([bytes.buffer as ArrayBuffer], 'cert.pdf', { type: 'application/pdf' });
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      await act(async () => {
        input.dispatchEvent(new Event('change', { bubbles: true }));
        await vi.waitFor(() => expect(validate).toHaveBeenCalledOnce(), { timeout: 5000 });
        const report = await validate.mock.results[0].value;
        expect(report.overall).toBe('PASS');
      });
      expect(container.textContent).toContain('Selected: cert.pdf');
      expectValid();
      // Compress tab: same file is already there, button enabled.
      const compressTab = [...container.querySelectorAll('button')]
        .find((b) => b.textContent?.includes('Compress'))!;
      await act(async () => compressTab.click());
      expect(container.textContent).toContain('Selected: cert.pdf');
      const compressBtn = [...container.querySelectorAll('button')]
        .find((b) => b.textContent?.includes('Compress PDF')) as HTMLButtonElement;
      expect(compressBtn.disabled).toBe(false);
      // Back to Check a PDF: result still shown, no re-upload needed.
      const checkTab = [...container.querySelectorAll('button')]
        .find((b) => b.textContent?.includes('Check a PDF'))!;
      await act(async () => {
        checkTab.click();
      });
      expect(container.textContent).toContain('Selected: cert.pdf');
      expectValid();
    } finally {
      validate.mockRestore();
      errors.mockRestore();
      await act(async () => root.unmount());
      container.remove();
    }
  });
});

describe('PDF file adding (live QA 2026-12-12)', () => {
  async function renderTools() {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => root.render(<PdfTools />));
    const openTab = async (name: string) => {
      const tab = [...container.querySelectorAll('button')]
        .find((b) => b.textContent?.includes(name))!;
      await act(async () => tab.click());
    };
    const pick = async (selector: string, files: File[]) => {
      const input = container.querySelector(selector) as HTMLInputElement;
      Object.defineProperty(input, 'files', { value: files, configurable: true });
      await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
    };
    const actionButton = (name: string) => [...container.querySelectorAll('button')]
      .filter((b) => b.textContent?.includes(name)).slice(-1)[0] as HTMLButtonElement;
    return { container, root, openTab, pick, actionButton };
  }

  it('merge: adding PDFs one by one accumulates, remove works, Merge enables at 2', async () => {
    const { container, root, openTab, pick, actionButton } = await renderTools();
    await openTab('Merge PDFs');
    expect(container.textContent).toContain('Add PDF');
    expect(actionButton('Merge PDFs').disabled).toBe(true);

    await pick('#pdf-merge-files', [new File(['a'], 'a.pdf', { type: 'application/pdf' })]);
    expect(container.textContent).toContain('a.pdf');
    expect(container.textContent).toContain('Add one more PDF to merge.');
    expect(actionButton('Merge PDFs').disabled).toBe(true);

    // Second pick appends instead of replacing the first file.
    await pick('#pdf-merge-files', [new File(['b'], 'b.pdf', { type: 'application/pdf' })]);
    expect(container.textContent).toContain('a.pdf');
    expect(container.textContent).toContain('b.pdf');
    expect(actionButton('Merge PDFs').disabled).toBe(false);

    const removeA = container.querySelector('[aria-label="Remove a.pdf"]') as HTMLButtonElement;
    await act(async () => removeA.click());
    expect(container.textContent).not.toContain('a.pdf');
    expect(container.textContent).toContain('b.pdf');
    expect(actionButton('Merge PDFs').disabled).toBe(true);
    await act(async () => root.unmount());
    container.remove();
  });

  it('images: adding images one by one accumulates and remove works', async () => {
    const { container, root, openTab, pick, actionButton } = await renderTools();
    await openTab('Images to PDF');
    expect(container.textContent).toContain('Add image');
    expect(actionButton('Create PDF').disabled).toBe(true);

    await pick('#pdf-images-files', [new File(['x'], 'photo.jpg', { type: 'image/jpeg' })]);
    await pick('#pdf-images-files', [new File(['y'], 'sign.png', { type: 'image/png' })]);
    expect(container.textContent).toContain('photo.jpg');
    expect(container.textContent).toContain('sign.png');
    expect(actionButton('Create PDF').disabled).toBe(false);

    const removePhoto = container.querySelector('[aria-label="Remove photo.jpg"]') as HTMLButtonElement;
    await act(async () => removePhoto.click());
    expect(container.textContent).not.toContain('photo.jpg');
    expect(container.textContent).toContain('sign.png');
    await act(async () => root.unmount());
    container.remove();
  });

  it('native file inputs are hidden behind clear buttons on every tab', async () => {
    const { container, root, openTab } = await renderTools();
    const tabs: Array<[string, string, string]> = [
      ['Check a PDF', '#pdf-inspect-file', 'Choose PDF'],
      ['Images to PDF', '#pdf-images-files', 'Add image'],
      ['Merge PDFs', '#pdf-merge-files', 'Add PDF'],
      ['Extract PDF pages', '#pdf-split-file', 'Choose PDF'],
      ['Rotate', '#pdf-rotate-file', 'Choose PDF'],
      ['Compress', '#pdf-compress-file', 'Choose PDF'],
    ];
    for (const [tabName, selector, buttonText] of tabs) {
      await openTab(tabName);
      const input = container.querySelector(selector) as HTMLInputElement;
      expect(input.className).toContain('sr-only');
      expect(container.textContent).toContain(buttonText);
      expect(container.textContent).not.toContain('No file chosen');
    }
    await act(async () => root.unmount());
    container.remove();
  });
});
