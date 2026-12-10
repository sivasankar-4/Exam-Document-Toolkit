import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import PdfTools from './PdfTools';

describe('PDF tool control labels', () => {
  it('associates the inspection size and PDF file labels with their controls', () => {
    const html = renderToStaticMarkup(<PdfTools />);
    expect(html).toContain('for="pdf-inspect-max-size-kb"');
    expect(html).toContain('id="pdf-inspect-max-size-kb"');
    expect(html).toContain('for="pdf-inspect-file"');
    expect(html).toContain('id="pdf-inspect-file"');
    expect(html).not.toContain('aria-label="Choose a file"');
  });
});
