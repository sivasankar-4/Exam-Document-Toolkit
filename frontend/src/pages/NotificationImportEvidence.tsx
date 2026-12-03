import type { ReactNode } from 'react';

export type ImportField = { value: string; evidence: string; page: number };
export type DocumentImportField = {
  documentType: string;
  documentTypeCode: string;
  evidence: string;
  page: number;
  fields: Record<string, ImportField | null>;
};
export type ImportPreview = {
  fields: Record<string, ImportField | null>;
  documentSpecs: DocumentImportField[];
  warnings: string[];
};

const NOTICE_FIELDS = [
  ['authorityName', 'Issuing authority'],
  ['examName', 'Examination name'],
  ['title', 'Notification title'],
  ['identifier', 'Notification identifier'],
  ['publicationDate', 'Official publication date'],
  ['applicationStartDate', 'Application opening date'],
  ['applicationEndDate', 'Application closing date'],
  ['examDate', 'Examination date'],
  ['examYear', 'Examination year'],
];

const SPEC_FIELDS = [
  ['mandatory', 'Required'],
  ['acceptedInputFormats', 'Accepted formats'],
  ['outputFormat', 'Output format'],
  ['minSizeBytes', 'Minimum size (bytes)'],
  ['maxSizeBytes', 'Maximum size (bytes)'],
  ['widthPx', 'Width (px)'],
  ['heightPx', 'Height (px)'],
  ['minWidthPx', 'Minimum width (px)'],
  ['maxWidthPx', 'Maximum width (px)'],
  ['minHeightPx', 'Minimum height (px)'],
  ['maxHeightPx', 'Maximum height (px)'],
  ['aspectRatio', 'Aspect ratio'],
  ['backgroundRule', 'Background'],
];

export function ImportEvidence({ field }: { field: ImportField | null | undefined }) {
  return field ? (
    <div className="mt-1 text-sm text-secondary">
      <p className="font-semibold">PDF page {field.page}</p>
      <blockquote className="whitespace-pre-wrap break-words">{field.evidence}</blockquote>
    </div>
  ) : <p className="mt-1 text-sm text-secondary">Not found</p>;
}

function ExtractedValue({ field, children }: { field: ImportField | null | undefined; children?: ReactNode }) {
  return (
    <dd className="min-w-0">
      {field && <p className="break-words text-sm text-ink">{children ?? field.value}</p>}
      <ImportEvidence field={field} />
    </dd>
  );
}

export function ImportEvidencePanel({ preview }: { preview: ImportPreview }) {
  return (
    <div className="space-y-3">
      {preview.warnings.length > 0 && (
        <ul className="rounded border border-warning bg-warning-subtle px-4 py-2 text-sm text-warning-text">
          {preview.warnings.map((warning, index) => <li key={index}>{warning}</li>)}
        </ul>
      )}
      <h4 className="type-h4">Extracted notification details</h4>
      <p className="text-sm text-secondary">
        Compare each result against the cited PDF text before saving. Dates are shown in YYYY-MM-DD format.
      </p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {NOTICE_FIELDS.map(([key, label]) => (
          <div key={key}>
            <dt className="label">{label}</dt>
            <ExtractedValue field={preview.fields[key]} />
          </div>
        ))}
      </dl>
      <h4 className="type-h4">Extracted document specifications</h4>
      <p className="text-sm text-secondary">
        Evidence is kept with the draft. Requirements without an explicit required or optional status remain evidence only.
      </p>
      {preview.documentSpecs.length === 0 ? <p className="text-sm text-secondary">Not found</p> : (
        <ul className="space-y-2">
          {preview.documentSpecs.map((spec, index) => (
            <li key={index} className="rounded border border-line p-3">
              <h5 className="font-semibold text-ink">{spec.documentType}</h5>
              <ImportEvidence field={{ value: spec.documentType, page: spec.page, evidence: spec.evidence }} />
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                {SPEC_FIELDS.map(([key, label]) => (
                  <div key={key}>
                    <dt className="label">{label}</dt>
                    <ExtractedValue field={spec.fields[key]} />
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
