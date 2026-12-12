import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ToolkitProvider } from '../state/ToolkitContext';
import ImageToolPage from './ImageToolPage';

describe('Photo Resizer default dimensions', () => {
  it('labels 350 × 450 px as editable starting values, not exam requirements', () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/tools/photo">
        <ToolkitProvider>
          <ImageToolPage variant="photo" />
        </ToolkitProvider>
      </StaticRouter>,
    );

    expect(html).toContain(
      'Starting dimensions are 350 × 450 px. Edit them to match your exam notice; these values are not confirmed requirements for any exam.',
    );
    for (const field of ['width', 'height', 'min-size-kb', 'max-size-kb', 'format']) {
      expect(html).toContain(`id="spec-custom-photo-${field}"`);
      expect(html).toContain(`for="spec-custom-photo-${field}"`);
    }
    expect(html).toContain('for="file-custom-photo"');
    expect(html).toContain('id="file-custom-photo"');
    expect(html).toContain('>Choose image</label>');
    expect(html).toContain('value="350"');
    expect(html).toContain('value="450"');
  });
});
