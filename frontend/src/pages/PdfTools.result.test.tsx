// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import PdfTools from './PdfTools';
import { inspectPdf, mergePdfs } from '../processing/pdf';

vi.mock('../processing/pdf', () => ({
  bestEffortCompress: vi.fn(),
  extractPages: vi.fn(),
  imagesToPdf: vi.fn(),
  inspectPdf: vi.fn(),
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
});
