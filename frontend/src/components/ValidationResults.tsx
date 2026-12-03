import type { ValidationReport, CheckStatus } from '../validation/validate';
import { formatBytes } from '../types';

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

const STATUS_MEANING: Record<CheckStatus, string> = {
  PASS: 'This technical requirement is satisfied.',
  REVIEW: 'This needs a visual or human check — the tool cannot confirm it automatically.',
  FAIL: 'This technical requirement is not satisfied. Correct it before you apply.',
};

export default function ValidationResults({ report }: { report: ValidationReport }) {
  return (
    <div className="mt-4 rounded-card border border-line bg-subtle p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="type-h4">Validation results</h3>
        <StatusBadge status={report.overall} />
      </div>
      <p className="mt-1 text-xs text-secondary" role="status">
        {STATUS_MEANING[report.overall]}{' '}
        {report.detectedFormat ? `Format: ${report.detectedFormat} · ` : ''}
        Size: {formatBytes(report.sizeBytes)}
        {report.widthPx ? ` · ${report.widthPx} × ${report.heightPx} px` : ''}
        {report.pdfPageCount != null ? ` · ${report.pdfPageCount} page(s)` : ''}
      </p>
      <ul className="mt-3 space-y-2">
        {report.checks.map((check, i) => (
          <li key={i} className="rounded bg-surface px-3 py-2 text-sm">
            <div className="flex items-start justify-between gap-3">
              <span className="font-medium text-ink">{check.name}</span>
              <StatusBadge status={check.status} />
            </div>
            <dl className="mt-1 space-y-0.5 text-xs text-secondary">
              <div className="flex gap-1">
                <dt className="shrink-0 font-medium">Requirement:</dt>
                <dd>{check.requirement}</dd>
              </div>
              <div className="flex gap-1">
                <dt className="shrink-0 font-medium">Your file:</dt>
                <dd>{check.actual}</dd>
              </div>
              <div className="flex gap-1">
                <dt className="shrink-0 font-medium">Expected:</dt>
                <dd>{check.expected}</dd>
              </div>
              {check.status !== 'PASS' && (
                <div className="flex gap-1">
                  <dt className="shrink-0 font-medium">What to do:</dt>
                  <dd>{check.action}</dd>
                </div>
              )}
            </dl>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-secondary">
        Validation checks the technical rules in the specification. It cannot guarantee that an
        examination authority will accept the file — always re-check the official notification.
      </p>
    </div>
  );
}
