// @vitest-environment jsdom
/** Validation results stay simple: plain check name + PASS/FAIL only. */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import ValidationResults from './ValidationResults';
import type { ValidationCheck, ValidationReport } from '../validation/validate';

function check(name: string, status: ValidationCheck['status'], action = 'No action needed.'): ValidationCheck {
  return {
    name,
    status,
    detail: 'technical detail',
    mandatory: true,
    requirement: 'technical requirement',
    actual: 'technical actual',
    expected: 'technical expected',
    action,
  };
}

async function render(report: ValidationReport): Promise<string> {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<ValidationResults report={report} />);
  });
  const text = container.textContent ?? '';
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  return text;
}

describe('ValidationResults simple display', () => {
  it('shows plain names with PASS and no technical text', async () => {
    const text = await render({
      overall: 'PASS',
      detectedFormat: 'PDF',
      sizeBytes: 37547,
      widthPx: null,
      heightPx: null,
      pdfPageCount: 1,
      checks: [
        check('File format', 'PASS'),
        check('MIME type consistency', 'PASS'),
        check('Minimum file size', 'PASS'),
        check('Maximum file size', 'PASS'),
        check('PDF readability', 'PASS'),
      ],
    });
    expect(text).toContain('File format');
    expect(text).toContain('File type');
    expect(text).toContain('Opening the PDF');
    // Minimum + maximum merge into one File size row.
    expect(text.match(/File size/g)).toHaveLength(1);
    expect(text).not.toMatch(/MIME|Requirement:|Your file:|Expected:|technical/);
  });

  it('uses neutral labels for failed checks and does not award a size pass without a limit', async () => {
    const text = await render({
      overall: 'FAIL', detectedFormat: 'JPEG', sizeBytes: 5000,
      widthPx: null, heightPx: null, pdfPageCount: null,
      checks: [
        { ...check('File size', 'PASS'), mandatory: false },
        check('Image readability', 'FAIL', 'Choose another image.'),
      ],
    });
    expect(text).toContain('Opening the image');
    expect(text).toContain('No size limit entered');
    expect(text).not.toContain('PASS');
    expect(text).not.toContain('opens successfully');
  });

  it('a failed check shows one short next step, nothing else', async () => {
    const text = await render({
      overall: 'FAIL',
      detectedFormat: 'JPEG',
      sizeBytes: 5000,
      widthPx: 900,
      heightPx: 1200,
      pdfPageCount: null,
      checks: [
        check('File format', 'PASS'),
        check('Minimum file size', 'FAIL', 'Use a larger file, at least 10 kB.'),
        check('Maximum file size', 'PASS'),
      ],
    });
    expect(text).toContain('File size');
    expect(text).toContain('FAIL');
    expect(text).toContain('Use a larger file, at least 10 kB.');
    expect(text.match(/File size/g)).toHaveLength(1);
    expect(text).not.toMatch(/Requirement:|Your file:|Expected:|technical/);
  });
});
