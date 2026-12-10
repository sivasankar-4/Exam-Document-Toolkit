import type { ValidationReport } from '../validation/validate';

export function simplifyPdfValidation(report: ValidationReport): ValidationReport {
  return {
    ...report,
    checks: report.checks.map((check) => {
      if (check.name === 'File format') {
        const actual = check.status === 'PASS' ? 'The file is a PDF.' : 'This is not a recognised PDF file.';
        return {
          ...check,
          requirement: 'The file must be a PDF.',
          detail: actual,
          actual,
          expected: 'A PDF file.',
          action: check.status === 'PASS' ? 'No action needed.' : 'Choose a valid PDF file and try again.',
        };
      }

      if (check.name === 'MIME type consistency') {
        const actual =
          check.status === 'PASS'
            ? 'The file is labelled as a PDF, which matches its contents.'
            : 'The file type label does not match the PDF contents.';
        return {
          ...check,
          name: 'File type',
          requirement: 'The type shown for the file must match its contents.',
          detail: actual,
          actual,
          expected: 'The file must be labelled as PDF.',
          action:
            check.status === 'PASS'
              ? 'No action needed.'
              : 'Choose a PDF file whose type matches its contents. Changing the file name will not change what is in the file.',
        };
      }

      return check;
    }),
  };
}
