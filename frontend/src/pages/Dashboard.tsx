import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import JSZip from 'jszip';
import { getNotification, getNotificationSources, getRequirements, isNotFound } from '../api/client';
import type { DocumentSpec, ExamNotification, OfficialSource } from '../types';
import { formatBytes } from '../types';
import { SpecSummary, VerifiedBadge } from '../components/ui';
import ImageTool, { type ImageToolVariant } from '../components/ImageTool';
import ValidationResults, { StatusBadge } from '../components/ValidationResults';
import { validateBlob, type ValidationReport } from '../validation/validate';
import { downloadBlob, safeFileName } from '../processing/image';
import { useToolkit } from '../state/ToolkitContext';

function variantFor(spec: DocumentSpec): ImageToolVariant {
  const code = spec.documentTypeCode.toUpperCase();
  if (code.includes('SIGNATURE')) return 'signature';
  if (code.includes('THUMB')) return 'thumb';
  if (code.includes('DECLARATION')) return 'declaration';
  return 'photo';
}

function isPdfSpec(spec: DocumentSpec): boolean {
  return spec.outputFormat?.toUpperCase() === 'PDF' || spec.documentTypeCode.toUpperCase().includes('PDF');
}

/** Inline PDF preparation for certificate-type documents: upload → inspect → validate → keep. */
function PdfSpecTool({ spec }: { spec: DocumentSpec }) {
  const toolkit = useToolkit();
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const validation = await validateBlob(file, spec);
      setReport(validation);
      setName(file.name);
      toolkit.setPrepared({
        specKey: spec.key,
        fileName: `${safeFileName(file.name.replace(/\.[^.]+$/, ''))}.pdf`,
        blob: file,
        report: validation,
      });
    } catch {
      setError('That PDF could not be read. It may be corrupted or encrypted.');
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">
        Upload the certificate PDF. It is checked on your device only. To resize, merge or convert
        files first, use the <Link to="/tools/pdf" className="font-medium text-brand-700 underline">PDF toolkit</Link>.
      </p>
      <input type="file" accept="application/pdf" className="input" onChange={(e) => void onFile(e.target.files?.[0])} />
      {name && <p className="text-sm text-slate-600">Selected: {name}</p>}
      {error && <div className="rounded-lg border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger">{error}</div>}
      {report && <ValidationResults report={report} />}
    </div>
  );
}

export default function Dashboard() {
  const { notificationId } = useParams();
  const toolkit = useToolkit();
  const [notification, setNotification] = useState<ExamNotification | null>(null);
  const [sources, setSources] = useState<OfficialSource[]>([]);
  const [specs, setSpecs] = useState<DocumentSpec[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [specKey, setSpecKey] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);
  const [zipDone, setZipDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    void (async () => {
      try {
        const id = Number(notificationId);
        const [n, s, r] = await Promise.all([
          getNotification(id),
          getNotificationSources(id),
          getRequirements(id),
        ]);
        if (cancelled) return;
        if (n.demo || !n.verified || n.status !== 'PUBLISHED') {
          setLoadError('This notification is not available.');
          return;
        }
        setNotification(n);
        setSources(s);
        setSpecs(r);
      } catch (error) {
        if (!cancelled) setLoadError(isNotFound(error)
          ? 'This notification is not available.'
          : 'The official document checklist could not be loaded.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [notificationId]);

  // Progress is computed from ACTUAL validation states (UI spec Screen 05),
  // not from whether a file was merely uploaded.
  const preparedSpecs = specs.filter((s) => toolkit.prepared[s.key]);
  const completed = preparedSpecs.length;
  const readyCount = preparedSpecs.filter((s) => toolkit.prepared[s.key].report.overall === 'PASS').length;
  const attentionCount = preparedSpecs.filter((s) => toolkit.prepared[s.key].report.overall !== 'PASS').length;
  const missingCount = specs.length - completed;
  const mandatorySpecs = specs.filter((s) => s.mandatory);
  const mandatoryDone = mandatorySpecs.filter((s) => toolkit.prepared[s.key]).length;

  async function downloadAll() {
    setZipping(true);
    setZipDone(false);
    try {
      const zip = new JSZip();
      for (const spec of specs) {
        const prepared = toolkit.prepared[spec.key];
        if (prepared) zip.file(prepared.fileName, prepared.blob);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, 'exam-documents.zip');
      setZipDone(true);
    } finally {
      setZipping(false);
    }
  }

  if (loading) return <p className="text-sm text-slate-500">Loading document checklist.</p>;
  if (loadError) return (
    <div className="card space-y-2">
      <p role="alert" className="text-sm text-danger">{loadError}</p>
      <Link to="/exams" className="text-sm font-medium text-primary underline">Return to examinations</Link>
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="type-h1">
          {notification ? notification.title : 'Document checklist'}
        </h1>
        {notification && (
          <p className="mt-1 text-sm text-slate-600">
            Notification ID: {notification.identifier} · Version {notification.version} · Status: {notification.status}
            {notification.officialUrl && (
              <>
                {' · '}
                <a href={notification.officialUrl} target="_blank" rel="noreferrer" className="font-medium text-primary underline">
                  Official notification source
                </a>
              </>
            )}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          {notification?.verified ? <VerifiedBadge /> : null}
        </div>
      </div>

      {sources.length > 0 && (
        <section className="card">
          <h2 className="font-bold text-brand-900">Official sources</h2>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">
            {sources.map((s) => (
              <li key={s.id}>
                {s.sourceType}
                {s.documentReference ? ` · ${s.documentReference}` : ''}
                {s.pageReference ? ` · ${s.pageReference}` : ''}
                {s.url ? (
                  <>
                    {' · '}
                    <a href={s.url} target="_blank" rel="noreferrer" className="text-brand-700 underline">
                      Open source
                    </a>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-bold text-brand-900">Progress</p>
            <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600" aria-live="polite">
              <div className="flex gap-1"><dt>Total required:</dt><dd className="font-semibold text-ink">{specs.length}</dd></div>
              <div className="flex gap-1"><dt>Ready (passed):</dt><dd className="font-semibold text-success">{readyCount}</dd></div>
              <div className="flex gap-1"><dt>Needs review or correction:</dt><dd className="font-semibold text-warning-text">{attentionCount}</dd></div>
              <div className="flex gap-1"><dt>Missing:</dt><dd className="font-semibold text-ink">{missingCount}</dd></div>
            </dl>
            <p className="mt-1 text-xs text-slate-500">
              {mandatoryDone} of {mandatorySpecs.length} mandatory documents prepared. Counts come
              from the validation result of each file, not just from an upload.
            </p>
          </div>
          <div
            className="h-2 w-40 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-valuenow={completed}
            aria-valuemin={0}
            aria-valuemax={specs.length}
            aria-label="Documents prepared"
          >
            <div
              className="h-full bg-primary transition-all duration-200"
              style={{ width: specs.length ? `${(completed / specs.length) * 100}%` : '0%' }}
            />
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Session progress: prepared files are kept only in this browser tab's memory — that is the
          privacy design (nothing is stored or uploaded), but it also means closing or reloading
          the tab loses them. Download finished files before you leave this page.
        </p>
      </div>

      {completed > 0 && (
        <section className="card" aria-labelledby="download-centre">
          <h2 id="download-centre" className="font-bold text-brand-900">Download centre</h2>
          <ul className="mt-3 divide-y divide-line">
            {preparedSpecs.map((spec) => {
              const prepared = toolkit.prepared[spec.key];
              return (
                <li key={spec.key} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <div>
                    <p className="font-medium text-ink">{spec.documentTypeName}</p>
                    <p className="text-xs text-secondary">
                      {prepared.fileName} · {prepared.report.detectedFormat ?? 'File'} · {formatBytes(prepared.blob.size)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={prepared.report.overall} />
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => downloadBlob(prepared.blob, prepared.fileName)}
                    >
                      Download
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" className="btn-primary" disabled={zipping} onClick={() => void downloadAll()}>
              {zipping ? 'Preparing ZIP…' : 'Download all as ZIP'}
            </button>
            {zipDone && !zipping && (
              <p className="text-sm text-success" role="status">
                ✓ ZIP download started — check your browser's downloads.
              </p>
            )}
          </div>
        </section>
      )}

      {specs.length === 0 ? (
        <div className="card">
          <p className="font-semibold text-slate-700">No document requirements published for this notification yet.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {specs.map((spec) => {
            const prepared = toolkit.prepared[spec.key];
            const open = openKey === spec.key;
            return (
              <li key={spec.key} className="card">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-brand-900">
                      {spec.documentTypeName}
                      <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${spec.mandatory ? 'bg-brand-50 text-brand-800' : 'bg-slate-100 text-slate-600'}`}>
                        {spec.mandatory ? 'Mandatory' : 'Optional'}
                      </span>
                    </p>
                    <p className="mt-0.5 text-sm text-slate-500">
                      {prepared
                        ? `Prepared: ${prepared.fileName} · ${formatBytes(prepared.blob.size)}`
                        : 'Pending'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {prepared ? <StatusBadge status={prepared.report.overall} /> : (
                      <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-bold text-slate-500">
                        PENDING
                      </span>
                    )}
                    <button
                      type="button"
                      className="btn-ghost"
                      aria-expanded={specKey === spec.key}
                      onClick={() => setSpecKey(specKey === spec.key ? null : spec.key)}
                    >
                      {specKey === spec.key ? 'Hide requirements' : 'Requirements'}
                    </button>
                    <button
                      type="button"
                      className={open ? 'btn-secondary' : 'btn-primary'}
                      onClick={() => setOpenKey(open ? null : spec.key)}
                    >
                      {open ? 'Close' : prepared ? 'Redo' : 'Prepare'}
                    </button>
                    {prepared && (
                      <button type="button" className="btn-secondary" onClick={() => downloadBlob(prepared.blob, prepared.fileName)}>
                        Download
                      </button>
                    )}
                  </div>
                </div>
                {specKey === spec.key && (
                  <div className="mt-3">
                    <SpecSummary spec={spec} />
                  </div>
                )}
                {open && (
                  <div className="mt-4 border-t border-slate-100 pt-4">
                    {isPdfSpec(spec) ? (
                      <PdfSpecTool spec={spec} />
                    ) : (
                      <ImageTool spec={spec} variant={variantFor(spec)} registerKey={spec.key} />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
