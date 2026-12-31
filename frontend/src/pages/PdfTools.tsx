import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  inspectPdf,
  isReadableImage,
  isReadablePdf,
  type PdfInfo,
} from '../processing/pdf';
import { downloadBlob } from '../processing/image';
import { formatBytes, type DocumentSpec } from '../types';
import ValidationResults from '../components/ValidationResults';
import { Spinner } from '../components/ui';
import {
  A4Icon,
  CompressIcon,
  ImagesToPdfIcon,
  InspectIcon,
  MergeIcon,
  OrganizeIcon,
  RotateIcon,
  SplitIcon,
  SplitZipIcon,
} from '../components/ToolIcons';
import { validateBlob, type ValidationReport } from '../validation/validate';
import { simplifyPdfValidation } from './pdfValidationCopy';
import ImagePages, { imageAccept } from '../components/ImagePages';
import ToolSteps from '../components/ToolSteps';
import { useCompactLayout } from '../components/useCompactLayout';
import { PdfExample } from '../components/WorkedExamples';
import { runPdfJob } from '../processing/pdfJobClient';
import { inspectForExport, PAGE_EXPORT_LIMITS, pageExportError } from '../processing/pageExports';
import { inspectA4, a4Error } from '../processing/a4';
import PdfPageOrder from '../components/PdfPageOrder';
import type { PdfJob } from '../processing/pdfJob';
import type { ScanPair } from '../processing/scanCompression';

function ScanReview({ scans }: { scans: ScanPair[] }) {
  const [index, setIndex] = useState(0);
  const [original, setOriginal] = useState(false);
  const [zoom, setZoom] = useState(false);
  const image = original ? scans[index].before : scans[index].after;
  const [url, setUrl] = useState('');
  useEffect(() => {
    const src = URL.createObjectURL(image);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [image]);
  return <section className="space-y-2">
    <h3>Review the embedded scans</h3>
    <p>These are images only. The full PDF may include rotation, cropping or other content. Open the downloaded PDF and check every page, small print, stamps and codes before submitting.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-secondary" disabled={!index} onClick={() => setIndex(index - 1)}>Previous scan</button>
      <button type="button" className="btn-secondary" disabled={index + 1 === scans.length} onClick={() => setIndex(index + 1)}>Next scan</button>
      <button type="button" className="btn-secondary" onClick={() => setOriginal(!original)}>{original ? 'Show result' : 'Show original'}</button>
      <button type="button" className="btn-secondary" onClick={() => setZoom(!zoom)}>{zoom ? 'Fit image' : 'Actual pixels'}</button>
    </div>
    <p role="status">Page {index + 1} of {scans.length} · {original ? 'Original' : 'Result'}</p>
    <div className="max-h-96 overflow-auto" tabIndex={0} aria-label="Scan preview">
      {url && <img src={url} className={zoom ? 'max-w-none' : 'max-h-96 max-w-full'} alt={'Scan on page ' + (index + 1)} />}
    </div>
  </section>;
}
import { previewSources, type ImagePage } from '../processing/imagePage';

type Tab = 'inspect' | 'images' | 'merge' | 'split' | 'rotate' | 'compress' | 'organize' | 'splitZip' | 'a4';

const TABS: Array<{ id: Tab; label: string; icon: ComponentType }> = [
  { id: 'inspect', label: 'Check a PDF', icon: InspectIcon },
  { id: 'images', label: 'Images to PDF', icon: ImagesToPdfIcon },
  { id: 'merge', label: 'Merge PDFs', icon: MergeIcon },
  { id: 'split', label: 'Extract PDF pages', icon: SplitIcon },
  { id: 'rotate', label: 'Rotate', icon: RotateIcon },
  { id: 'compress', label: 'Compress', icon: CompressIcon },
  { id: 'organize', label: 'Organize', icon: OrganizeIcon },
  { id: 'splitZip', label: 'Split to ZIP', icon: SplitZipIcon },
  { id: 'a4', label: 'Resize PDF to A4', icon: A4Icon },
];

function fileList(files: FileList | null): File[] {
  return files ? Array.from(files) : [];
}

/**
 * Single-PDF picker. The native input is hidden behind a clear button so the
 * browser's "Choose File / No file chosen" box never shows next to the
 * Selected line.
 */
function SinglePdfPicker({
  id,
  file,
  onPick,
}: {
  id: string;
  file: File | null;
  onPick: (file: File | undefined) => void;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>PDF file</label>
      <input
        id={id}
        type="file"
        accept="application/pdf"
        className="file-picker-input sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          // Reset so choosing the same file again still fires onChange.
          e.target.value = '';
          onPick(picked);
        }}
      />
      <label htmlFor={id} className="file-picker-label btn-secondary cursor-pointer">
        {file ? 'Change PDF' : 'Choose PDF'}
      </label>
      {file && <p className="mt-1 break-words text-sm text-secondary" role="status">Selected: {file.name}</p>}
    </div>
  );
}

/**
 * Multi-file picker (Merge PDFs, Images to PDF). Files accumulate: each use
 * of the Add button appends to the visible list instead of replacing it, so
 * adding files one by one works. Each file can be removed.
 */
function FileListPicker({
  id,
  label,
  accept,
  files = [],
  addLabel,
  checking,
  helper,
  onAdd,
  onRemove,
}: {
  id: string;
  label: string;
  accept: string;
  files?: File[];
  addLabel: string;
  checking: boolean;
  helper: string;
  onAdd: (files: File[]) => void;
  onRemove?: (index: number) => void;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {onRemove && files.length > 0 && (
        <ul className="mb-2 space-y-1">
          {files.map((file, index) => (
            <li
              key={`${file.name}-${file.size}-${index}`}
              className="flex items-center justify-between gap-3 rounded bg-subtle px-3 py-2 text-sm"
            >
              <span className="min-w-0 truncate">
                {index + 1}. {file.name} ({formatBytes(file.size)})
              </span>
              <button
                type="button"
                className="btn-ghost shrink-0"
                aria-label={`Remove ${file.name}`}
                onClick={() => onRemove(index)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id={id}
        type="file"
        accept={accept}
        multiple
        disabled={checking}
        className="file-picker-input sr-only"
        onChange={(e) => {
          const picked = fileList(e.target.files);
          // Reset so the same file can be added again and every pick fires.
          e.target.value = '';
          if (picked.length > 0) onAdd(picked);
        }}
      />
      <label htmlFor={id} className="file-picker-label btn-secondary cursor-pointer">
        {addLabel}
      </label>
      <p className="mt-1 text-xs text-slate-600" role="status">
        {checking ? 'Checking files on this device…' : helper}
      </p>
    </div>
  );
}

function fileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function pdfLimitBytes(input: string): number | null | 'invalid' {
  const value = input.trim();
  if (!value) return null;
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(value)) return 'invalid';
  // Shift the decimal point before parsing. 1.001 * 1000 rounds below 1001.
  const bytes = Number(`${value}e3`);
  return Number.isFinite(bytes) && bytes > 0 ? bytes : 'invalid';
}

export default function PdfTools() {
  const compact = useCompactLayout();
  const [tab, setTab] = useState<Tab>('inspect');
  const [busy, setBusy] = useState(false);
  const [validatingAdd, setValidatingAdd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string; scans?: ScanPair[] } | null>(null);
  const [scanMode, setScanMode] = useState(false);
  const [quality, setQuality] = useState(0.9);

  // inspect
  const [info, setInfo] = useState<PdfInfo | null>(null);
  // Key of the file that passed inspection; only that file may seed Merge.
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  // Key of the last inspection attempt, so a failed/cancelled check is not
  // retried in a loop by the reuse effect below.
  const [inspectAttemptedKey, setInspectAttemptedKey] = useState<string | null>(null);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [maxKb, setMaxKb] = useState('');
  const maxBytes = pdfLimitBytes(maxKb);

  // multi-file ops
  const [images, setImages] = useState<ImagePage[]>([]);
  const nextPageId = useRef(1);
  const [pdfs, setPdfs] = useState<File[]>([]);
  // Inspected file already carried into Merge once; removing it must stick.
  const [mergeSeededKey, setMergeSeededKey] = useState<string | null>(null);

  // single-file ops
  const [single, setSingle] = useState<File | null>(null);
  const [range, setRange] = useState('1');
  const [angle, setAngle] = useState<90 | 180 | 270>(90);
  const pageMode = tab === 'organize' || tab === 'splitZip' || tab === 'a4' ? tab : null;
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [pageOrder, setPageOrder] = useState<number[]>([]);

  // Run-sequence token: a superseded run (newer run, or tab switch) must
  // never land its result/error on the current screen.
  const runSeqRef = useRef(0);
  const tabRef = useRef<Tab>('inspect');
  const maxKbTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function cancelRecheck() {
    if (maxKbTimerRef.current !== null) clearTimeout(maxKbTimerRef.current);
    maxKbTimerRef.current = null;
  }
  const jobRef = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState('');
  const cancelButton = useRef<HTMLButtonElement>(null);
  const downloadButton = useRef<HTMLButtonElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const returnToStart = useRef(false);
  useEffect(() => {
    // Leave focus alone if the user has already moved to another control.
    if (document.activeElement === document.body ||
        (busy && document.activeElement === startButton.current)) {
      if (progress && busy) cancelButton.current?.focus();
      else if (result) downloadButton.current?.focus();
      else if (returnToStart.current || (error && !busy)) startButton.current?.focus();
    }
    returnToStart.current = false;
  }, [progress, busy, result, error, note]);
  useEffect(() => () => {
    cancelRecheck();
    runSeqRef.current++;
    jobRef.current?.abort();
  }, []);

  function stopJob() {
    jobRef.current?.abort();
    jobRef.current = null;
    setProgress('');
    setValidatingAdd(false);
  }

  async function generate(job: PdfJob) {
    const controller = new AbortController();
    jobRef.current = controller;
    setProgress('Starting PDF processing...');
    try {
      return await runPdfJob(job, controller.signal, text => {
        if (!controller.signal.aborted) setProgress(text);
      });
    } finally {
      if (jobRef.current === controller) {
        jobRef.current = null;
        setProgress('');
      }
    }
  }

  /**
   * Any change to the inputs (file picked/added/removed, angle, page
   * range) makes the previous outcome stale: clear error/note/download
   * immediately and cancel any in-flight run so it cannot land a result
   * for inputs that are no longer on screen.
   */
  function clearOutcome() {
    stopJob();
    runSeqRef.current++;
    setBusy(false);
    setError(null);
    setNote(null);
    setResult(null);
  }

  function pickSingle(file: File | undefined) {
    if (!file) return;
    clearOutcome();
    setPageCount(null);
    setPageOrder([]);
    setSingle(file);
  }

  async function run(fn: (isCurrent: () => boolean) => Promise<void>) {
    stopJob();
    const seq = ++runSeqRef.current;
    const isCurrent = () => seq === runSeqRef.current;
    setBusy(true);
    setError(null);
    setNote(null);
    setResult(null);
    try {
      await fn(isCurrent);
    } catch (err) {
      if (!isCurrent()) return;
      setResult(null);
      console.error('PDF operation failed:', err);
      const pageError = tabRef.current === 'a4' ? a4Error(err) ?? pageExportError(err)
        : tabRef.current === 'organize' || tabRef.current === 'splitZip'
        ? pageExportError(err) : null;
      setError(
        pageError ?? (err instanceof Error && (err.message.startsWith('This PDF could not be opened') || err.message.startsWith('Enter a page range') || err.message.startsWith('Invalid page range') || err.message.startsWith('Pages must be') || err.message.includes('could not be opened'))
          ? err.message
          : tabRef.current === 'images'
            ? 'Could not create the PDF. Try fewer images at a time or use smaller JPEG or PNG copies.'
            : 'The operation failed. Please try again with the original PDF file.'),
      );
    } finally {
      if (isCurrent()) setBusy(false);
    }
  }

  function switchTab(next: Tab) {
    if (next === tab) return;
    cancelRecheck();
    clearOutcome();
    tabRef.current = next;
    setTab(next);
    setPageCount(null);
    setScanMode(false);
    // An inspection cancelled by leaving the tab (no report yet) may run
    // again on return.
    if (next !== 'inspect' && single && !report) {
      setInspectAttemptedKey(null);
    }
  }

  async function onInspect(file: File | undefined, limit = maxBytes) {
    if (!file) return;
    cancelRecheck();
    if (file !== single) setPageOrder([]);
    setSingle(file);
    // Clear the previous file's pages/report first: a corrupt file must
    // never sit under the last file's PASS report.
    setInfo(null);
    setReport(null);
    setInspectedKey(null);
    setInspectAttemptedKey(fileKey(file));
    if (limit === 'invalid') {
      clearOutcome();
      return;
    }
    await run(async (isCurrent) => {
      const pdfInfo = await inspectPdf(file);
      if (!isCurrent()) return;
      setInfo(pdfInfo);
      setInspectedKey(fileKey(file));
      const spec: DocumentSpec | null = limit !== null
        ? {
            key: 'pdf-inspect', documentTypeCode: 'CERTIFICATE', documentTypeName: 'PDF document',
            mandatory: true, acceptedInputFormats: ['PDF'], outputFormat: 'PDF',
            minSizeBytes: null, maxSizeBytes: limit,
            widthPx: null, heightPx: null, minWidthPx: null, maxWidthPx: null,
            minHeightPx: null, maxHeightPx: null, aspectRatio: null, backgroundRule: null,
            additionalInstructions: null, sourceReference: 'Entered by you', needsReview: false,
          }
        : null;
      const validation = await validateBlob(file, spec);
      if (!isCurrent()) return;
      setReport(validation);
    });
  }

  /**
   * Changing the maximum size after a check must not leave a PASS/FAIL
   * report computed against the old limit: clear the report at once and
   * re-check the same file against the new limit (debounced while typing).
   */
  function onMaxKbChange(value: string) {
    setMaxKb(value);
    cancelRecheck();
    // Also invalidate an in-flight inspection, even before it has any info.
    clearOutcome();
    setReport(null);
    const limit = pdfLimitBytes(value);
    if (tab !== 'inspect') {
      setInspectAttemptedKey(null);
      return;
    }
    if (!single || limit === 'invalid') return;
    maxKbTimerRef.current = setTimeout(() => {
      if (tabRef.current === 'inspect') void onInspect(single, limit);
    }, 400);
  }

  /**
   * Validate files as they are added: a file that is not a readable
   * PDF/image is rejected immediately, by name, instead of failing later.
   */
  async function onAddFiles(
    picked: File[],
    kind: 'pdf' | 'image',
    append: (files: File[]) => void,
  ) {

    // The list is about to change: the previous download/message no
    // longer matches it.
    clearOutcome();
    const controller = new AbortController();
    jobRef.current = controller;
    setValidatingAdd(true);
    try {
      const accepted: File[] = [];
      const rejected: string[] = [];
      for (const [index, file] of picked.entries()) {
        setProgress(`Checking file ${index + 1} of ${picked.length}...`);
        const readable = kind === 'pdf' ? await isReadablePdf(file) : await isReadableImage(file);
        if (controller.signal.aborted) return;
        if (readable) accepted.push(file);
        else rejected.push(kind === 'pdf'
          ? `${file.name} is not a readable PDF and was not added.`
          : `${file.name} could not be opened on this device and was not added. HEIC/HEIF needs a compatible browser. Try a smaller JPEG or PNG copy.`);
      }
      if (accepted.length > 0) append(accepted);
      if (rejected.length > 0) setError(rejected.join(' '));
    } catch {
      if (!controller.signal.aborted) setError('Could not check these files. Please try again.');
    } finally {
      if (jobRef.current === controller) stopJob();
    }
  }

  useEffect(() => {
    if (tab === 'inspect' && single
      && inspectAttemptedKey !== fileKey(single)) {
      void onInspect(single);
    }
    // Only a PDF that passed Check a PDF carries into Merge, and only once:
    // an invalid checked file never seeds the list, and Remove sticks.
    if (tab === 'merge' && pdfs.length === 0 && single
      && inspectedKey === fileKey(single) && mergeSeededKey !== inspectedKey) {
      setMergeSeededKey(inspectedKey);
      setPdfs([single]);
    }
    // onInspect is stable enough for this reuse check; re-running on its
    // identity would loop through run()'s state resets.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, single, inspectedKey, inspectAttemptedKey, pdfs.length, mergeSeededKey]);

  // A shared file must pass the selected tool's own limits and signature guard.
  // Keep edits when revisiting Organize with the same file.
  useEffect(() => {
    if (!pageMode || !single) return;
    void run(async isCurrent => {
      const count = pageMode === 'a4' ? await inspectA4(single) : await inspectForExport(single, pageMode);
      if (!isCurrent()) return;
      setPageCount(count);
      if (pageMode === 'organize') {
        setPageOrder(prev => prev.length ? prev : Array.from({ length: count }, (_, i) => i));
      }
    });
  }, [single, pageMode]);

  const limitField = (
    <div>
      <label className="label" htmlFor="pdf-inspect-max-size-kb">Maximum file size (KB, optional)</label>
      <input id="pdf-inspect-max-size-kb" type="text" inputMode="decimal" value={maxKb}
        aria-invalid={maxBytes === 'invalid'}
        aria-describedby={maxBytes === 'invalid' ? 'pdf-limit-error' : undefined}
        onChange={(e) => onMaxKbChange(e.target.value)} className="input w-48" placeholder="e.g. 300" />
      {maxBytes === 'invalid' && (
        <p id="pdf-limit-error" role="alert" className="mt-1 text-sm text-danger">
          Enter a maximum greater than 0 KB or leave it blank for no size limit.
        </p>
      )}
    </div>
  );
  const overLimit = tab === 'compress' && result && typeof maxBytes === 'number' && result.blob.size > maxBytes;
  const outcome = <>
    <div className={progress ? 'flex flex-wrap items-center gap-3' : note
      ? 'rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-900' : 'sr-only'}>
      <span role="status" aria-atomic="true">{progress || note}</span>
      {progress && (
        <button type="button" ref={cancelButton} className="btn-secondary" onClick={() => {
          returnToStart.current = true;
          clearOutcome();
          setNote('Cancelled. Your previous selections are unchanged.');
        }}>Cancel</button>
      )}
    </div>
    {!progress && busy && <Spinner label="Checking your PDF on this device." />}
    {error && <div className="rounded-lg border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{error}</div>}
    {result?.scans && <ScanReview scans={result.scans} />}
    {result && (
      <button type="button" ref={downloadButton} className={overLimit ? 'btn-secondary max-w-full break-words' : 'btn-primary max-w-full break-words'} onClick={() => downloadBlob(result.blob, result.filename)}>
        Download {result.filename} ({formatBytes(result.blob.size)}){overLimit && ' — over limit'}
      </button>
    )}
  </>;

  const guidance = <>
    <ToolSteps mode={tab} />
    {(tab === 'inspect' || tab === 'compress') && <PdfExample />}
  </>;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="type-h1">PDF Tools</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Your files stay on this device.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="PDF tools">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => switchTab(t.id)}
            aria-pressed={tab === t.id}
            className={`chip gap-1.5 ${tab === t.id ? 'border-primary bg-primary text-white' : 'border-line-strong bg-surface text-ink'}`}
          >
            <t.icon />
            {t.label}
          </button>
        ))}
      </div>

      {!compact && guidance}
      {tab === 'images' && <p className="text-sm">Inspect the preview for cropped edges and missing pages. The tool cannot check the document content.</p>}
      {['merge', 'rotate', 'split'].includes(tab) && <p className="text-sm">Reopen the result to check order and orientation. These tools cannot tell which pages your application needs.</p>}
      {tab !== 'images' && !pageMode && outcome}

      <div className="card space-y-4">
        {tab === 'inspect' && (
          <>
            {limitField}
            <p className="text-sm">Check file size, page count and whether the PDF opens. 1 KB = 1,000 bytes.</p>
            <SinglePdfPicker id="pdf-inspect-file" file={single} onPick={(file) => void onInspect(file)} />
            {info && (
              <p className="text-sm text-slate-700">
                Pages: <strong>{info.pageCount}</strong> · Size: <strong>{formatBytes(info.sizeBytes)}</strong>
                {info.title ? ` · Title: ${info.title}` : ''}
              </p>
            )}
            {report && <ValidationResults report={simplifyPdfValidation(report)} />}
            {report && single && typeof maxBytes === 'number' && single.size > maxBytes && (
              <button type="button" className="btn-secondary" onClick={() => switchTab('compress')}>
                Try compression with this limit
              </button>
            )}
          </>
        )}

        {tab === 'images' && (
          <>
            <ImagePages pages={images} checking={validatingAdd}
              onChange={next => { clearOutcome(); setImages(next); }}
              onReplace={(id, file) => void onAddFiles([file], 'image', ([replacement]) => {
                setImages(prev => prev.map(page => page.id === id
                  ? { ...page, file: replacement, turns: 0 } : page));
              })}
            />
            <FileListPicker
              id="pdf-images-files"
              label="Images (in page order)"
              accept={imageAccept}
              addLabel="Add image"
              checking={validatingAdd}
              helper={`${images.length ? images.length + (images.length === 1 ? ' image added.' : ' images added.') : 'No images added yet.'} Pages are made in the order shown. Use JPEG, PNG (up to 32 megapixels) or, on supported browsers, HEIC/HEIF.`}
              onAdd={(picked) => void onAddFiles(picked, 'image', (files) => {
                const added = files.map(file => ({ file, id: nextPageId.current++, turns: 0 as const }));
                setImages(prev => [...prev, ...added]);
              })}
            />
            <button type="button" ref={startButton} className="btn-primary" disabled={busy || validatingAdd || images.length === 0}
              onClick={() => void run(async (isCurrent) => {
                const { blob, pages } = await generate({
                  kind: 'images',
                  files: images.map(({ file }) => previewSources.get(file)?.source ?? file),
                  turns: images.map(page => page.turns),
                });
                if (!isCurrent()) return;
                setResult({ blob, filename: 'images-combined.pdf' });
                setNote(`Created a ${pages}-page PDF (${formatBytes(blob.size)}). Use the Download button to save it.`);
              })}>
              {busy ? 'Working…' : 'Create PDF'}
            </button>
            {outcome}
          </>
        )}

        {tab === 'merge' && (
          <>
            {!compact && <p className="text-sm">Combine PDFs in the order you add them.</p>}
            <FileListPicker
              id="pdf-merge-files"
              label={compact ? 'PDF files (merged in the order added)' : 'PDF files (in merge order)'}
              accept="application/pdf"
              files={pdfs}
              addLabel="Add PDF"
              checking={validatingAdd}
              helper={pdfs.length === 1
                ? 'Add one more PDF to merge.'
                : !pdfs.length ? 'No PDFs added yet.' : `${pdfs.length} PDFs added.`}
              onAdd={(picked) => void onAddFiles(picked, 'pdf', (files) => setPdfs((prev) => [...prev, ...files]))}
              onRemove={(index) => { clearOutcome(); setPdfs((prev) => prev.filter((_, i) => i !== index)); }}
            />
            <button type="button" ref={startButton} className="btn-primary" disabled={busy || validatingAdd || pdfs.length < 2}
              onClick={() => void run(async (isCurrent) => {
                const { blob, pages } = await generate({ kind: 'merge', files: pdfs });
                if (!isCurrent()) return;
                setResult({ blob, filename: 'merged.pdf' });
                setNote(`Merged into one ${pages}-page PDF (${formatBytes(blob.size)}). Use the Download button to save it.`);
              })}>
              {busy ? 'Working…' : 'Merge PDFs'}
            </button>
          </>
        )}

        {tab === 'split' && (
          <>
            <SinglePdfPicker id="pdf-split-file" file={single} onPick={pickSingle} />
            <div>
              <label className="label" htmlFor="pdf-split-pages">Pages to extract (example: 1-3 or 1,4,6)</label>
              <input id="pdf-split-pages" value={range} onChange={(e) => { clearOutcome(); setRange(e.target.value); }} className="input w-48" />
            </div>
            <button type="button" ref={startButton} className="btn-primary" disabled={busy || !single}
              onClick={() => void run(async (isCurrent) => {
                if (!single) return;
                const { blob, pages } = await generate({ kind: 'split', file: single, range });
                if (!isCurrent()) return;
                setResult({ blob, filename: 'extracted-pages.pdf' });
                setNote(`Extracted ${pages} page(s) into a new PDF (${formatBytes(blob.size)}). Use the Download button to save it.`);
              })}>
              {busy ? 'Working…' : 'Extract pages'}
            </button>
          </>
        )}

        {pageMode === 'a4' && (
          <>
            <SinglePdfPicker id="pdf-a4-file" file={single} onPick={pickSingle} />
            <p className="text-sm">Fit each page to portrait or landscape A4 without stretching. Up to 20 MB and 100 pages. Use an unsigned PDF without forms, annotations or layers.</p>
            {pageCount !== null && (
              <>
                <p>{pageCount} {pageCount === 1 ? 'page' : 'pages'} · Check small text and margins before printing.</p>
                <button type="button" ref={startButton} className="btn-primary" disabled={busy}
                  onClick={() => void run(async isCurrent => {
                    if (!single) return;
                    const { blob, pages } = await generate({ kind: 'a4', file: single });
                    if (!isCurrent()) return;
                    setResult({ blob, filename: 'resized-a4.pdf' });
                    setNote(`Created an A4 copy with ${pages} ${pages === 1 ? 'page' : 'pages'}. Reopen it to review the layout.`);
                  })}>
                  {busy ? 'Working.' : 'Create A4 PDF'}
                </button>
              </>
            )}
            {outcome}
          </>
        )}

        {(pageMode === 'organize' || pageMode === 'splitZip') && (
          <>
            <SinglePdfPicker id={'pdf-' + pageMode + '-file'} file={single} onPick={pickSingle} />
            <p className="text-sm">
              {pageMode === 'organize' ? 'Move or remove pages in one PDF.' : 'Save one PDF per page in a ZIP.'}
              {' '}Up to {PAGE_EXPORT_LIMITS.inputBytes / 1_000_000} MB and {PAGE_EXPORT_LIMITS[pageMode]} pages.
              {' '}Keep signed originals unchanged.
            </p>
            {pageCount !== null && pageCount < 2 && <p role="alert">Choose a PDF with at least two pages.</p>}
            {pageCount !== null && pageCount >= 2 && (
              <>
                {pageMode === 'organize' ? (
                  <PdfPageOrder count={pageCount} order={pageOrder} onChange={order => {
                    clearOutcome();
                    setPageOrder(order);
                  }} />
                ) : <p role="status">{pageCount} pages will make {pageCount} separate PDFs.</p>}
                <button type="button" ref={startButton} className="btn-primary" disabled={busy}
                  onClick={() => void run(async isCurrent => {
                    if (!single) return;
                    const { blob, pages } = await generate(pageMode === 'organize'
                      ? { kind: 'organize', file: single, indices: pageOrder }
                      : { kind: 'splitZip', file: single });
                    if (!isCurrent()) return;
                    setResult({ blob, filename: pageMode === 'organize' ? 'organized.pdf' : 'split-pages.zip' });
                    setNote(pageMode === 'organize'
                      ? `Created a ${pages}-page PDF. Reopen it and check the page order.`
                      : `Created ${pages} separate PDFs. Extract the ZIP and check each file.`);
                  })}>
                  {busy ? 'Working.' : pageMode === 'organize' ? 'Create organized PDF' : 'Create ZIP'}
                </button>
              </>
            )}
            {outcome}
          </>
        )}

        {tab === 'rotate' && (
          <>
            <SinglePdfPicker id="pdf-rotate-file" file={single} onPick={pickSingle} />
            <div>
              <label className="label" htmlFor="pdf-rotate-angle">Rotate all pages by</label>
              <select id="pdf-rotate-angle" value={angle} onChange={(e) => { clearOutcome(); setAngle(Number(e.target.value) as 90 | 180 | 270); }} className="input w-48">
                <option value={90}>90° clockwise</option>
                <option value={180}>180°</option>
                <option value={270}>270° clockwise</option>
              </select>
            </div>
            <button type="button" ref={startButton} className="btn-primary" disabled={busy || !single}
              onClick={() => void run(async (isCurrent) => {
                if (!single) return;
                const { blob, pages } = await generate({ kind: 'rotate', file: single, angle });
                if (!isCurrent()) return;
                setResult({ blob, filename: 'rotated.pdf' });
                setNote(`Rotated all ${pages} page(s) by ${angle}° (${formatBytes(blob.size)}). Use the Download button to save it.`);
              })}>
              {busy ? 'Working…' : 'Rotate PDF'}
            </button>
          </>
        )}

        {tab === 'compress' && (
          <>
            <div className="rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-text">
              Compression is best effort. Re-saving a PDF can reduce its size, but it may still
              exceed your limit. Use Check a PDF to recheck the downloaded file. If needed,
              try a smaller, legible scan.
            </div>
            {limitField}
            <p className="text-sm">Shared with Check a PDF. The limit checks the result.{!compact && ' It does not force a smaller file.'}</p>
            <SinglePdfPicker id="pdf-compress-file" file={single} onPick={pickSingle} />
            <fieldset className="space-y-2">
              <legend>Compression method</legend>
              <label className="flex min-h-[44px] items-center gap-2">
                <input type="radio" name="compression" checked={!scanMode} onChange={() => { clearOutcome(); setScanMode(false); }} />
                Standard · keep image quality
              </label>
              <label className="flex min-h-[44px] items-center gap-2">
                <input type="radio" name="compression" checked={scanMode} onChange={() => { clearOutcome(); setScanMode(true); }} />
                Recompress scans · may lose detail
              </label>
              <p className="text-sm">Keep signed documents unchanged. Re-saving can invalidate signatures.</p>
              {scanMode && <>
                <p>For simple PDFs with one RGB JPEG per page. Processing stays in your browser. Your original is unchanged. Size and readability are not guaranteed.</p>
                <p className="text-sm">Up to 8 MB and 12 pages. Each scan must fit within 5,200 pixels per side, 9 megapixels per scan and 36 megapixels total.</p>
                <label className="label" htmlFor="scan-quality">JPEG quality</label>
                <select id="scan-quality" className="input" value={quality} onChange={e => { clearOutcome(); setQuality(Number(e.target.value)); }}>
                  <option value="0.9">High (90)</option>
                  <option value="0.8">Balanced (80)</option>
                  <option value="0.7">Smaller (70) · check fine print</option>
                </select>
                <p className="text-sm">Only the chosen setting is tried. Unchanged scans are kept if re-encoding would not save space.</p>
                {single && <button type="button" className="btn-secondary" onClick={() => downloadBlob(single, single.name)}>Save original PDF</button>}
              </>}
            </fieldset>
            <button type="button" ref={startButton} className="btn-primary" disabled={busy || !single || maxBytes === 'invalid'}
              onClick={() => void run(async (isCurrent) => {
                if (!single) return;
                const { blob, note: compressNote, scans } = await generate(scanMode
                  ? { kind: 'scan', file: single, quality }
                  : { kind: 'compress', file: single });
                if (!isCurrent()) return;
                if (blob.size < single.size) {
                  setResult({ blob, filename: 'compressed.pdf', scans });
                }
                const best = Math.min(single.size, blob.size);
                const limit = typeof maxBytes === 'number' ? maxBytes : null;
                const status = limit === null ? 'No maximum entered.'
                  : best > limit
                    ? 'Still above your ' + maxKb + ' KB limit. Reduce by at least ' + Math.ceil(best - limit).toLocaleString('en-US') + ' more bytes.'
                    : (blob.size < single.size ? 'The new copy' : 'The original') + ' meets your ' + maxKb + ' KB size limit.';
                const next = limit !== null && best > limit
                  ? ' Export a smaller PDF from the source document. For scans, crop blank borders and rescan, then check small text and stamps before submitting.'
                  : ' Check the pages before submitting.';
                setNote(status + ' Original: ' + formatBytes(single.size) + ' · Result: ' + formatBytes(blob.size) + '. ' + compressNote + next);
              })}>
              {busy ? 'Working…' : 'Compress PDF'}
            </button>
          </>
        )}
      </div>
      {compact && guidance}
    </div>
  );
}
