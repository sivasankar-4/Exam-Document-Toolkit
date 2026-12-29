import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import * as layout from '../components/useCompactLayout';
import PdfTools from './PdfTools';

describe('PDF tool control labels', () => {
  it('puts the optional limit and picker before help on phones and retains desktop order', () => {
    const compact = vi.spyOn(layout, 'useCompactLayout').mockReturnValueOnce(true);
    try {
      const mobile = renderToStaticMarkup(<PdfTools />);
      const desktop = renderToStaticMarkup(<PdfTools />);
      expect(mobile).toMatch(/Maximum file size \(KB, optional\).*Choose PDF.*How to use this tool.*When compression helps/s);
      expect(desktop).toMatch(/How to use this tool.*When compression helps.*Choose PDF/s);
    } finally {
      compact.mockRestore();
    }
  });

  it('associates the inspection size and PDF file labels with their controls', () => {
    const html = renderToStaticMarkup(<PdfTools />);
    expect(html).toContain('How to use this tool');
    expect(html).toContain('A 600 KB file exceeds a 500 KB limit');
    expect(html).toContain('for="pdf-inspect-max-size-kb"');
    expect(html).toContain('id="pdf-inspect-max-size-kb"');
    expect(html).toContain('for="pdf-inspect-file"');
    expect(html).toContain('id="pdf-inspect-file"');
    expect(html).not.toContain('aria-label="Choose a file"');
  });

  it('uses the same plain names as the homepage and tools page', () => {
    const html = renderToStaticMarkup(<PdfTools />);
    expect(html).toContain('>PDF Tools</h1>');
    expect(html).toContain('Check a PDF');
    expect(html).not.toContain('PDF Toolkit');
    expect(html).not.toContain('Inspect &amp; validate');
  });
});
