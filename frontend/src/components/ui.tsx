import type { ReactNode } from 'react';
import type { DocumentSpec } from '../types';
import { formatBytes } from '../types';

export function DemoBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-warning bg-warning-subtle px-2 py-0.5 text-[11px] font-bold text-warning-text">
      <span aria-hidden="true">⚠</span> Demonstration data — not a verified official preset
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-success bg-success-subtle px-2 py-0.5 text-[11px] font-bold text-success">
      <span aria-hidden="true">✓</span> Verified official specification
    </span>
  );
}

export function UnverifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-subtle px-2 py-0.5 text-[11px] font-bold text-secondary">
      <span aria-hidden="true">?</span> Not verified — do not treat as authoritative
    </span>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-secondary" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </span>
  );
}

export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="card space-y-2">
          <div className="skeleton h-4 w-2/3" />
          <div className="skeleton h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="card text-center">
      <p className="type-h4">{title}</p>
      {children && <div className="mt-1 text-sm text-secondary">{children}</div>}
    </div>
  );
}

export function Alert({
  tone,
  children,
}: {
  tone: 'warning' | 'danger' | 'info' | 'success';
  children: ReactNode;
}) {
  const styles = {
    warning: 'border-warning bg-warning-subtle text-warning-text',
    danger: 'border-danger bg-danger-subtle text-danger',
    info: 'border-info bg-info-subtle text-info',
    success: 'border-success bg-success-subtle text-success',
  } as const;
  const icons = { warning: '⚠', danger: '✕', info: 'ℹ', success: '✓' } as const;
  return (
    <div className={`flex gap-2 rounded border px-4 py-3 text-sm ${styles[tone]}`} role="alert">
      <span aria-hidden="true">{icons[tone]}</span>
      <div className="text-ink">{children}</div>
    </div>
  );
}

export function SpecSummary({ spec, hideEditableFields = false }: { spec: DocumentSpec; hideEditableFields?: boolean }) {
  const rows: Array<[string, string]> = [];
  if (!hideEditableFields && spec.outputFormat) rows.push(['Output format', spec.outputFormat]);
  // The resizer picker already names both formats. Keep narrower document restrictions visible.
  const inputs = spec.acceptedInputFormats?.join(', ');
  if (inputs && !(hideEditableFields && inputs === 'JPEG, PNG')) rows.push(['Accepted input', inputs]);
  if (!hideEditableFields && spec.widthPx && spec.heightPx) rows.push(['Dimensions', `${spec.widthPx} × ${spec.heightPx} px`]);
  if (spec.minWidthPx || spec.maxWidthPx) rows.push(['Width range', `${spec.minWidthPx ?? '—'} – ${spec.maxWidthPx ?? '—'} px`]);
  if (spec.minHeightPx || spec.maxHeightPx) rows.push(['Height range', `${spec.minHeightPx ?? '—'} – ${spec.maxHeightPx ?? '—'} px`]);
  if (spec.minSizeBytes != null || spec.maxSizeBytes != null) {
    const { minSizeBytes: min, maxSizeBytes: max } = spec;
    rows.push(['File size', min == null ? `Up to ${formatBytes(max)}`
      : max == null ? `At least ${formatBytes(min)}`
      : `${formatBytes(min)} – ${formatBytes(max)}`]);
  }
  if (spec.aspectRatio) rows.push(['Aspect ratio', spec.aspectRatio]);
  if (spec.backgroundRule) rows.push(['Background', spec.backgroundRule]);
  // A user-entered specification has no source worth showing the applicant —
  // the visible "Source: Entered by you…" line is noise. Official sources
  // (from a published notification) are still shown.
  if (spec.sourceReference && !spec.sourceReference.startsWith('Entered by you')) {
    rows.push(['Source', spec.sourceReference]);
  }
  if (!rows.length && !spec.additionalInstructions) return null;
  return (
    <div className="rounded bg-subtle p-3">
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <dt className="font-medium text-secondary">{k}:</dt>
            <dd className="text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      {spec.additionalInstructions && (
        <p className="mt-2 text-xs text-secondary">{spec.additionalInstructions}</p>
      )}
      {spec.needsReview && (
        <p className="mt-2 rounded bg-warning-subtle px-2 py-1 text-xs font-medium text-warning-text">
          This requirement is flagged for review: the official wording is ambiguous. Read the original
          instruction in the notification before submitting.
        </p>
      )}
    </div>
  );
}
