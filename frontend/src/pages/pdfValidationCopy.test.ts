import { describe, expect, it } from 'vitest';
import type { ValidationReport } from '../validation/validate';
import { simplifyPdfValidation } from './pdfValidationCopy';

function pdfReport(): ValidationReport {
  return {
    overall: 'PASS',
    detectedFormat: 'PDF',
    sizeBytes: 120,
    widthPx: null,
    heightPx: null,
    pdfPageCount: 1,
    checks: [
      {
        name: 'File format',
        status: 'PASS',
        detail: 'Detected PDF from file signature.',
        mandatory: true,
        requirement: 'The file must be a JPEG, PNG or PDF with a recognisable file signature.',
        actual: 'Detected PDF from file signature.',
        expected: 'A JPEG, PNG or PDF signature.',
        action: 'No action needed.',
      },
      {
        name: 'MIME type consistency',
        status: 'PASS',
        detail: 'Declared type application/pdf matches the file signature.',
        mandatory: true,
        requirement: 'The file type reported by the browser must match the real file contents.',
        actual: 'Declared type application/pdf matches the file signature.',
        expected: 'The declared type and the file signature agree.',
        action: 'No action needed.',
      },
      {
        name: 'PDF readability',
        status: 'PASS',
        detail: 'PDF opened and has 1 page(s).',
        mandatory: true,
        requirement: 'The PDF must open correctly so it can be checked.',
        actual: 'PDF opened and has 1 page(s).',
        expected: 'A readable, unencrypted PDF.',
        action: 'No action needed.',
      },
    ],
  };
}

describe('PDF validation wording', () => {
  it('uses plain file-format and file-type wording only in the PDF results', () => {
    const report = simplifyPdfValidation(pdfReport());
    const format = report.checks.find((check) => check.name === 'File format');
    const fileType = report.checks.find((check) => check.name === 'File type');
    const readability = report.checks.find((check) => check.name === 'PDF readability');

    expect(format?.requirement).toBe('The file must be a PDF.');
    expect(format?.actual).toBe('The file is a PDF.');
    expect(format?.detail).toBe('The file is a PDF.');
    expect(format?.expected).toBe('A PDF file.');
    expect(fileType?.actual).toBe('The file is labelled as a PDF, which matches its contents.');
    expect(fileType?.detail).toBe('The file is labelled as a PDF, which matches its contents.');
    expect(fileType?.requirement).toBe('The type shown for the file must match its contents.');
    expect(fileType?.name).toBe('File type');
    expect(readability?.detail).toBe('PDF opened and has 1 page(s).');
    expect(`${format?.detail} ${fileType?.detail}`).not.toMatch(/MIME|signature/i);
    expect(report.overall).toBe('PASS');
  });

  it('gives a clear next step when the file type label does not match', () => {
    const report = pdfReport();
    report.checks[1] = {
      ...report.checks[1],
      status: 'FAIL',
    };

    const fileType = simplifyPdfValidation(report).checks.find((check) => check.name === 'File type');

    expect(fileType?.actual).toBe('The file type label does not match the PDF contents.');
    expect(fileType?.action).toBe(
      'Choose a PDF file whose type matches its contents. Changing the file name will not change what is in the file.',
    );
  });
});
