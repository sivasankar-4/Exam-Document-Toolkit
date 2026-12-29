import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useCompactLayout } from '../components/useCompactLayout';
import { ToolkitProvider } from '../state/ToolkitContext';
import { SpecSummary } from '../components/ui';
import { blankSpec } from '../components/SpecForm';
import ImageToolPage from './ImageToolPage';

vi.mock('../components/useCompactLayout', () => ({ useCompactLayout: vi.fn(() => false) }));

describe('Photo Resizer default dimensions', () => {
  it.each([true, false])('places a single picker in reading order with limits and guidance (compact=%s)', compact => {
    vi.mocked(useCompactLayout).mockReturnValueOnce(compact);
    const html = renderToStaticMarkup(
      <StaticRouter location="/tools/photo?preset=jee-main&minKb=10&maxKb=200">
        <ToolkitProvider><ImageToolPage variant="photo" /></ToolkitProvider>
      </StaticRouter>,
    );
    expect(html.match(/type="file"/g)).toHaveLength(1);
    expect(html).toContain('These limits are unverified.');
    expect(html).toContain('aria-describedby="file-label-custom-photo file-limits-custom-photo"');
    const picker = html.indexOf('id="file-custom-photo"');
    const limits = html.indexOf('id="spec-custom-photo-max-size-kb"');
    const guide = html.indexOf('How to use this tool');
    expect(Math.min(picker, limits, guide)).toBeGreaterThan(0);
    expect(picker < limits).toBe(compact);
    expect(limits < guide).toBe(compact);
  });

  it.each([true, false])('keeps upload guidance once and scopes the unit note (custom=%s)', custom => {
    const html = renderToStaticMarkup(
      <StaticRouter location={custom ? '/tools/custom' : '/tools/photo'}>
        <ToolkitProvider><ImageToolPage variant="photo" custom={custom} /></ToolkitProvider>
      </StaticRouter>,
    );
    expect(html.includes('1 KB = 1,000 bytes.')).toBe(!custom);
    expect(html).not.toContain('Accepted input:');
    expect(html).toContain('JPEG or PNG, up to 25 MB. Your photo stays on your device.');
    expect(html).toContain('Make sure your face is centred and fully visible.');
  });

  it('retains a narrower input restriction', () => {
    const spec = { ...blankSpec('photo', 'PHOTOGRAPH', 'Photo', 350, 450), acceptedInputFormats: ['JPEG'] };
    expect(renderToStaticMarkup(<SpecSummary spec={spec} hideEditableFields />)).toContain('Accepted input:');
  });

  it('labels 350 × 450 px as editable starting values, not exam requirements', () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/tools/photo">
        <ToolkitProvider>
          <ImageToolPage variant="photo" />
        </ToolkitProvider>
      </StaticRouter>,
    );

    expect(html).toContain('How to use this tool');
    expect(html).toContain('A 60 KB image exceeds a 50 KB maximum');
    expect(html).toContain(
      'Starting dimensions are examples. Check your exam notice before preparing.',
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
    expect(html).not.toContain('Dimensions:</dt>');
    expect(html).not.toContain('Output format:</dt>');
  });
});

describe('One-sided size limits', () => {
  it.each([[null, 1000, 'Up to 1.0 KB'], [2000, null, 'At least 2.0 KB']] as const)(
    'explains %s to %s bytes without a placeholder', (minSizeBytes, maxSizeBytes, expected) => {
      const spec = { ...blankSpec('photo', 'PHOTOGRAPH', 'Photo', 350, 450), minSizeBytes, maxSizeBytes };
      expect(renderToStaticMarkup(<SpecSummary spec={spec} />)).toContain(expected);
    },
  );
});
