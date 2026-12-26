import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PdfTools from './PdfTools';

describe('PDF tool control labels', () => {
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
