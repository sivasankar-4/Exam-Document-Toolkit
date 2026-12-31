import type { ValidationReport, ValidationCheck, CheckStatus } from '../validation/validate';

const STATUS_META: Record<CheckStatus, { icon: string; label: string; classes: string }> = {
  PASS: { icon: '✓', label: 'PASS', classes: 'bg-success-subtle text-success border-success' },
  REVIEW: { icon: '!', label: 'REVIEW', classes: 'bg-warning-subtle text-warning-text border-warning' },
  FAIL: { icon: '✕', label: 'FAIL', classes: 'bg-danger-subtle text-danger border-danger' },
};

export function StatusBadge({ status }: { status: CheckStatus }) {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-bold ${meta.classes}`}
      aria-label={`Status: ${meta.label}`}
    >
      <span aria-hidden="true">{meta.icon}</span>
      {meta.label}
    </span>
  );
}

/**
 * Plain display names. Technical check names from the validation engine are
 * shown in simple words, and checks that mean the same thing to an applicant
 * (minimum + maximum size, required/accepted format + type label) merge into
 * one row.
 */
const PLAIN_NAMES: Record<string, string> = {
  'Required format': 'File type',
  'Accepted formats': 'File type',
  'MIME type consistency': 'File type',
  'Minimum file size': 'File size',
  'Maximum file size': 'File size',
  'Exact dimensions': 'Dimensions',
  'Aspect ratio': 'Image shape',
  'Background rule': 'Background',
  'Image readability': 'Opening the image',
  'PDF readability': 'Opening the PDF',
  'PDF page count': 'Pages',
  'Specification review flag': 'Check it yourself',
};

const STATUS_RANK: Record<CheckStatus, number> = { PASS: 0, REVIEW: 1, FAIL: 2 };

interface DisplayRow {
  name: string;
  status: CheckStatus | null;
  action: string | null;
}

function toDisplayRows(checks: ValidationCheck[]): DisplayRow[] {
  const rows: DisplayRow[] = [];
  for (const check of checks) {
    const name = PLAIN_NAMES[check.name] ?? check.name;
    const existing = rows.find((row) => row.name === name);
    if (!existing) {
      rows.push({
        name,
        status: check.name === 'File size' && !check.mandatory ? null : check.status,
        action: check.status === 'PASS' ? null : check.action,
      });
    } else if (!existing.status || STATUS_RANK[check.status] > STATUS_RANK[existing.status]) {
      existing.status = check.status;
      existing.action = check.action;
    }
  }
  return rows;
}

export default function ValidationResults({ report, expandable = false, settingsOnly = false }: {
  report: ValidationReport; expandable?: boolean; settingsOnly?: boolean;
}) {
  const rows = toDisplayRows(report.checks);
  const Wrapper = expandable ? 'details' : 'div';
  const Heading = expandable ? 'summary' : 'div';
  return (
    <Wrapper key={report.overall} open={expandable ? report.overall !== 'PASS' : undefined}
      className="group mt-4 rounded-card border border-line bg-subtle p-4">
      <Heading className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 group-open:mb-2 [&:is(summary)]:cursor-pointer">
        <h3 className="type-h4">{settingsOnly ? 'Editor settings only' : 'File check results'}</h3>
        <StatusBadge status={report.overall} />
        {expandable && <span aria-hidden="true" className="text-sm text-primary">
          <span className="group-open:hidden">Show checks ▾</span>
          <span className="hidden group-open:inline">Hide checks ▴</span>
        </span>}
      </Heading>
      {report.overall === 'PASS' && (
        <p className="mt-1 text-sm text-secondary">PASS covers only the checks performed. Exam acceptance is not guaranteed.</p>
      )}
      <ul className="mt-3 space-y-2">
        {rows.map((row) => (
          <li key={row.name} className="rounded bg-surface px-3 py-2 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="font-medium text-ink">{row.name}</span>
              {row.status ? <StatusBadge status={row.status} /> : <span>No size limit entered</span>}
            </div>
            {row.action && <p className="mt-1 text-xs text-secondary">{row.action}</p>}
          </li>
        ))}
      </ul>
    </Wrapper>
  );
}
