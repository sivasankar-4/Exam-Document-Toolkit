// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PdfTools from './PdfTools';
import { previewSources } from '../processing/imagePage';
import {
  imagesToPdf, inspectPdf, isReadableImage, isReadablePdf, mergePdfs,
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
  validateBlob: vi.fn(async () => ({
    overall: 'PASS',
    checks: [{
      name: 'PDF readability', status: 'PASS', detail: 'PDF loads successfully with 3 page(s).',
      mandatory: true, requirement: 'Readable', actual: 'Readable', expected: 'Readable',
      action: 'No action needed.',
    }],
    detectedFormat: 'PDF', sizeBytes: 10, widthPx: null, heightPx: null, pdfPageCount: 3,
  })),
}));

const UNREADABLE = 'This PDF could not be opened. It may be damaged, empty, password-protected, or not a real PDF. Choose the original PDF file and try again.';

async function renderTools() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<PdfTools />));
  const flush = async () => {
    await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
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
  const cleanup = async () => {
    await act(async () => root.unmount());
    container.remove();
  };
  return { container, openTab, pick, actionButton, flush, cleanup };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(isReadablePdf).mockResolvedValue(true);
  vi.mocked(isReadableImage).mockResolvedValue(true);
  vi.mocked(inspectPdf).mockResolvedValue({ pageCount: 3, sizeBytes: 1234, title: null });
});

describe('PdfTools batch A2 (FUNC-003 / LIVE-001 / LIVE-002 / UX-002)', () => {
  it('FUNC-003: corrupt file after a valid one shows no stale pages or PASS report', async () => {
    vi.mocked(inspectPdf).mockImplementation(async (file: Blob) => {
      if ((file as File).name === 'bad.pdf') throw new Error(UNREADABLE);
      return { pageCount: 3, sizeBytes: 1234, title: null };
    });
    const { container, pick, cleanup } = await renderTools();
    await pick('#pdf-inspect-file', [new File(['%PDF-1.4'], 'good.pdf', { type: 'application/pdf' })]);
    expect(container.textContent).toContain('Pages:');
    expect(container.textContent).toContain('3');
    expect(container.textContent).toContain('Opening the PDF');

    await pick('#pdf-inspect-file', [new File(['garbage'], 'bad.pdf', { type: 'application/pdf' })]);
    expect(container.textContent).toContain('Selected: bad.pdf');
    expect(container.textContent).toContain('could not be opened');
    expect(container.textContent).not.toContain('Pages:');
    expect(container.textContent).not.toContain('Opening the PDF');
    await cleanup();
  });

  it('FUNC-003: switching tab mid-merge keeps the result off the new tab', async () => {
    let resolveMerge!: (blob: Blob) => void;
    vi.mocked(mergePdfs).mockReturnValue(new Promise<Blob>((resolve) => { resolveMerge = resolve; }));
    const { container, openTab, pick, actionButton, flush, cleanup } = await renderTools();
    await openTab('Merge PDFs');
    await pick('#pdf-merge-files', [
      new File(['a'], 'a.pdf', { type: 'application/pdf' }),
      new File(['b'], 'b.pdf', { type: 'application/pdf' }),
    ]);
    await act(async () => actionButton('Merge PDFs').click());
    await openTab('Rotate');
    await act(async () => { resolveMerge(new Blob(['x'], { type: 'application/pdf' })); });
    await flush();
    expect(container.textContent).not.toContain('Download merged.pdf');
    expect(container.textContent).not.toContain('Merged into one');
    await cleanup();
  });

  it('LIVE-001: an invalid checked PDF does not carry into the Merge list', async () => {
    vi.mocked(inspectPdf).mockRejectedValue(new Error(UNREADABLE));
    const { container, openTab, pick, cleanup } = await renderTools();
    await pick('#pdf-inspect-file', [new File(['garbage'], 'bad.pdf', { type: 'application/pdf' })]);
    expect(container.textContent).toContain('could not be opened');
    await openTab('Merge PDFs');
    expect(container.textContent).not.toContain('bad.pdf');
    expect(container.textContent).toContain('No PDFs added yet.');
    await cleanup();
  });

  it('LIVE-001: a valid checked PDF seeds Merge once and Remove sticks', async () => {
    const { container, openTab, pick, flush, cleanup } = await renderTools();
    await pick('#pdf-inspect-file', [new File(['%PDF-1.4'], 'cert.pdf', { type: 'application/pdf' })]);
    expect(validateBlob).toHaveBeenCalled();
    await openTab('Merge PDFs');
    expect(container.textContent).toContain('cert.pdf');
    const remove = container.querySelector('[aria-label="Remove cert.pdf"]') as HTMLButtonElement;
    await act(async () => remove.click());
    await flush();
    expect(container.textContent).not.toContain('cert.pdf');
    expect(container.textContent).toContain('No PDFs added yet.');
    await cleanup();
  });

  it('LIVE-002: Merge rejects a fake PDF on add, naming it; valid files still add', async () => {
    vi.mocked(isReadablePdf).mockImplementation(async (file: Blob) => (file as File).name !== 'fake.pdf');
    const { container, openTab, pick, cleanup } = await renderTools();
    await openTab('Merge PDFs');
    await pick('#pdf-merge-files', [
      new File(['a'], 'a.pdf', { type: 'application/pdf' }),
      new File(['not a pdf'], 'fake.pdf', { type: 'application/pdf' }),
    ]);
    expect(container.textContent).toContain('fake.pdf is not a readable PDF and was not added.');
    expect(container.textContent).toContain('a.pdf');
    expect(container.querySelector('[aria-label="Remove fake.pdf"]')).toBeNull();
    await cleanup();
  });

  it('LIVE-002: Images rejects an unreadable file on add, naming it', async () => {
    vi.mocked(isReadableImage).mockImplementation(async (file: Blob) => (file as File).name !== 'fake.jpg');
    const { container, openTab, pick, cleanup } = await renderTools();
    await openTab('Images to PDF');
    await pick('#pdf-images-files', [
      new File(['x'], 'photo.jpg', { type: 'image/jpeg' }),
      new File(['not an image'], 'fake.jpg', { type: 'image/jpeg' }),
    ]);
    expect(container.textContent).toContain('fake.jpg could not be opened on this device and was not added.');
    expect(container.textContent).toContain('Try a smaller JPEG or PNG copy');
    expect(container.textContent).toContain('photo.jpg');
    expect(container.querySelector('[aria-label="Remove fake.jpg"]')).toBeNull();
    await cleanup();
  });

  it('offers iPhone formats, keeps readable images in page order and explains unsupported files', async () => {
    const { container, openTab, pick, actionButton, cleanup } = await renderTools();
    await openTab('Images to PDF');
    const input = container.querySelector<HTMLInputElement>('#pdf-images-files')!;
    expect(input.accept.split(',')).toEqual(expect.arrayContaining([
      'image/jpeg', 'image/png', 'image/heic', 'image/heif', '.heic', '.heif',
    ]));
    const files = ['first.heic', 'second.jpg', 'unsupported.heif', 'last.png'].map((name) => new File(['x'], name));
    vi.mocked(isReadableImage).mockImplementation(async (file) => file !== files[2]);
    vi.mocked(imagesToPdf).mockResolvedValue(new Blob(['pdf']));
    await pick('#pdf-images-files', files);
    expect(container.querySelector('[role="alert"]')?.textContent).toMatch(/unsupported.heif.*compatible browser.*JPEG or PNG/);
    await act(async () => actionButton('Create PDF').click());
    expect(vi.mocked(imagesToPdf).mock.calls[0][0].map((file) => file.name))
      .toEqual(['first.heic', 'second.jpg', 'last.png']);
    expect(container.textContent).toContain('Created a 3-page PDF');
    await cleanup();
  });

  it('previews the current page order, fits rotated images on A4 and releases object URLs', async () => {
    const { container, openTab, pick, actionButton, cleanup } = await renderTools();
    const urls = new Set<string>();
    let id = 0;
    const original = URL;
    vi.stubGlobal('URL', class extends original {
      static createObjectURL() { const url = 'blob:test-' + id++; urls.add(url); return url; }
      static revokeObjectURL(url: string) { urls.delete(url); }
    });
    try {
      await openTab('Images to PDF');
      const files = ['one.jpg', 'two.jpg'].map(name => new File(['x'], name));
      for (const file of files) {
        previewSources.set(file, { source: file, width: 600, height: 360, orientation: 1, png: false });
      }
      await pick('#pdf-images-files', files);
      const dialog = container.querySelector('dialog')!;
      dialog.showModal = () => { dialog.open = true; };
      expect(container.querySelectorAll('ol img')).toHaveLength(2);
      await act(async () => actionButton('Move up').click());
      await act(async () => container.querySelector<HTMLButtonElement>('[aria-label^="Rotate page 1"]')!.click());
      await act(async () => container.querySelector<HTMLButtonElement>('[aria-label^="Preview page 1"]')!.click());
      expect(dialog.open).toBe(true);
      expect(dialog.querySelector('[role="img"]')?.getAttribute('aria-label')).toContain('two.jpg');
      const style = dialog.querySelector('img')!.style;
      expect(style.transform).toContain('rotate(90deg)');
      expect(parseFloat(style.width)).toBeCloseTo((841.89 - 72) / 595.28 * 100);
      await act(async () => actionButton('Next').click());
      expect(dialog.querySelector('[role="img"]')?.getAttribute('aria-label')).toContain('one.jpg');
      expect(urls.size).toBe(3);
    } finally {
      await cleanup();
      vi.stubGlobal('URL', original);
    }
    expect(urls.size).toBe(0);
  });

  it('keeps duplicate filenames independent and clears stale output after edits', async () => {
    const { container, openTab, pick, actionButton, cleanup } = await renderTools();
    const first = new File(['a'], 'scan.jpg');
    const second = new File(['b'], 'scan.jpg');
    const click = async (selector: string) => {
      const target = container.querySelector<HTMLButtonElement>(selector)!;
      await act(async () => target.click());
    };
    const create = async () => {
      await act(async () => actionButton('Create PDF').click());
      expect(container.textContent).toContain('Download images-combined.pdf');
    };
    vi.mocked(imagesToPdf).mockResolvedValue(new Blob(['pdf']));
    await openTab('Images to PDF');
    await pick('#pdf-images-files', [first, second]);
    expect(container.querySelector('#image-up-1')?.getAttribute('aria-disabled')).toBe('true');
    await click('#image-up-1');
    await create();
    await click('[aria-label^="Rotate page 1"]');
    expect(container.textContent).not.toContain('Download images-combined.pdf');
    await create();
    await click('#image-down-1');
    expect(document.activeElement?.id).toBe('image-down-1');
    expect(container.textContent).not.toContain('Download images-combined.pdf');
    await create();
    const [ordered, , turns] = vi.mocked(imagesToPdf).mock.calls[2];
    expect(ordered[0]).toBe(second);
    expect(ordered[1]).toBe(first);
    expect(turns).toEqual([0, 1]);
    await click('#image-up-1');
    await click('[aria-label="Remove scan.jpg"]');
    expect(document.activeElement?.id).toBe('image-up-2');
    expect(container.querySelectorAll('ol[aria-label="PDF pages"] li')).toHaveLength(1);
    expect(container.querySelector('ol[aria-label="PDF pages"] strong')?.textContent).toBe('Page 1');
    await cleanup();
  });

  it('preserves the old page on a failed replacement and resets only the replaced rotation on success', async () => {
    const { container, openTab, pick, actionButton, cleanup } = await renderTools();
    vi.mocked(imagesToPdf).mockResolvedValue(new Blob(['pdf']));
    await openTab('Images to PDF');
    await pick('#pdf-images-files', [new File(['1'], 'a.png'), new File(['2'], 'b.jpg')]);
    for (const button of container.querySelectorAll<HTMLButtonElement>('[aria-label^="Rotate page"]')) {
      await act(async () => button.click());
    }
    await act(async () => actionButton('Create PDF').click());
    vi.mocked(isReadableImage).mockResolvedValueOnce(false);
    await pick('#replace-1', [new File([], 'bad.png')]);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('bad.png');
    expect(container.querySelector('ol[aria-label="PDF pages"]')?.textContent).toContain('a.png');
    expect(container.textContent).not.toContain('Download images-combined.pdf');
    await pick('#replace-1', [new File(['3'], 'c.jpg')]);
    await act(async () => actionButton('Create PDF').click());
    const [ordered, , turns] = vi.mocked(imagesToPdf).mock.calls[1];
    expect(ordered.map(file => file.name)).toEqual(['c.jpg', 'b.jpg']);
    expect(turns).toEqual([0, 1]);
    await cleanup();
  });

  it('UX-002: merge success note does not point below for the Download button', async () => {
    vi.mocked(mergePdfs).mockResolvedValue(new Blob(['x'], { type: 'application/pdf' }));
    const { container, openTab, pick, actionButton, flush, cleanup } = await renderTools();
    await openTab('Merge PDFs');
    await pick('#pdf-merge-files', [
      new File(['a'], 'a.pdf', { type: 'application/pdf' }),
      new File(['b'], 'b.pdf', { type: 'application/pdf' }),
    ]);
    await act(async () => actionButton('Merge PDFs').click());
    await flush();
    expect(container.textContent).toContain('Download merged.pdf');
    expect(container.textContent).toContain('Use the Download button to save it.');
    expect(container.textContent).not.toContain('Download button below');
    await cleanup();
  });
});
