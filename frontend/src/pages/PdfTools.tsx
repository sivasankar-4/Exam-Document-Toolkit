import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  bestEffortCompress,
  extractPages,
  imagesToPdf,
  inspectPdf,
  isReadableImage,
  isReadablePdf,
  mergePdfs,
  parsePageRange,
  rotatePages,
  type PdfInfo,
} from '../processing/pdf';
import { downloadBlob } from '../processing/image';
import { formatBytes, type DocumentSpec } from '../types';
import ValidationResults from '../components/ValidationResults';
import { Spinner } from '../components/ui';
import {
  CompressIcon,
  ImagesToPdfIcon,
  InspectIcon,
  MergeIcon,
  RotateIcon,
  SplitIcon,
} from '../components/ToolIcons';
import { validateBlob, type ValidationReport } from '../validation/validate';
import { simplifyPdfValidation } from './pdfValidationCopy';

type Tab = 'inspect' | 'images' | 'merge' | 'split' | 'rotate' | 'compress';

const TABS: Array<{ id: Tab; label: string; icon: ComponentType }> = [
  { id: 'inspect', label: 'Check a PDF', icon: InspectIcon },
  { id: 'images', label: 'Images to PDF', icon: ImagesToPdfIcon },
  { id: 'merge', label: 'Merge PDFs', icon: MergeIcon },
  { id: 'split', label: 'Split / extract', icon: SplitIcon },
  { id: 'rotate', label: 'Rotate', icon: RotateIcon },
  { id: 'compress', label: 'Compress', icon: CompressIcon },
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
        {file ? 'Change file' : 'Choose file'}
      </label>
      {file && <p className="mt-1 text-sm text-secondary" role="status">Selected: {file.name}</p>}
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
  files,
  addLabel,
  helper,
  onAdd,
  onRemove,
}: {
  id: string;
  label: string;
  accept: string;
  files: File[];
  addLabel: string;
  helper: string;
  onAdd: (files: File[]) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      {files.length > 0 && (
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
      <p className="mt-1 text-xs text-slate-500" role="status">{helper}</p>
    </div>
  );
}

function fileKey(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export default function PdfTools() {
  const [tab, setTab] = useState<Tab>('inspect');
  const [busy, setBusy] = useState(false);
  const [validatingAdd, setValidatingAdd] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null);

  // inspect
  const [info, setInfo] = useState<PdfInfo | null>(null);
  // Key of the file that passed inspection; only that file may seed Merge.
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  // Key of the last inspection attempt, so a failed/cancelled check is not
  // retried in a loop by the reuse effect below.
  const [inspectAttemptedKey, setInspectAttemptedKey] = useState<string | null>(null);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [maxKb, setMaxKb] = useState('');

  // multi-file ops
  const [images, setImages] = useState<File[]>([]);
  const [pdfs, setPdfs] = useState<File[]>([]);
  // Inspected file already carried into Merge once; removing it must stick.
  const [mergeSeededKey, setMergeSeededKey] = useState<string | null>(null);

  // single-file ops
  const [single, setSingle] = useState<File | null>(null);
  const [range, setRange] = useState('1');
  const [angle, setAngle] = useState<90 | 180 | 270>(90);

  // Run-sequence token: a superseded run (newer run, or tab switch) must
  // never land its result/error on the current screen.
  const runSeqRef = useRef(0);
  const tabRef = useRef<Tab>('inspect');
  const maxKbTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * Any change to the inputs (file picked/added/removed, angle, page
   * range) makes the previous outcome stale: clear error/note/download
   * immediately and cancel any in-flight run so it cannot land a result
   * for inputs that are no longer on screen.
   */
  function clearOutcome() {
    runSeqRef.current++;
    setBusy(false);
    setError(null);
    setNote(null);
    setResult(null);
  }

  function pickSingle(file: File | undefined) {
    clearOutcome();
    setSingle(file ?? null);
  }

  async function run(fn: (isCurrent: () => boolean) => Promise<void>) {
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
      setError(
        err instanceof Error && (err.message.startsWith('This PDF could not be opened') || err.message.startsWith('Enter a page range') || err.message.startsWith('Invalid page range') || err.message.startsWith('Pages must be') || err.message.includes('could not be opened'))
          ? err.message
          : 'The operation failed. Please try again with the original PDF file.',
      );
    } finally {
      if (isCurrent()) setBusy(false);
    }
  }

  function switchTab(next: Tab) {
    // Cancel any in-flight run so its completion cannot land on the new tab.
    runSeqRef.current++;
    tabRef.current = next;
    setTab(next);
    setBusy(false);
    setError(null);
    setNote(null);
    setResult(null);
    // An inspection cancelled by leaving the tab (no report yet) may run
    // again on return.
    if (next !== 'inspect' && single && !report) {
      setInspectAttemptedKey(null);
    }
  }

  async function onInspect(file: File | undefined, maxKbValue: string = maxKb) {
    if (!file) return;
    setSingle(file);
    // Clear the previous file's pages/report first: a corrupt file must
    // never sit under the last file's PASS report.
    setInfo(null);
    setReport(null);
    setInspectedKey(null);
    setInspectAttemptedKey(fileKey(file));
    await run(async (isCurrent) => {
      const pdfInfo = await inspectPdf(file);
      if (!isCurrent()) return;
      setInfo(pdfInfo);
      setInspectedKey(fileKey(file));
      const maxKbNumber = Number(maxKbValue);
      const spec: DocumentSpec | null = maxKbValue && Number.isFinite(maxKbNumber) && maxKbNumber > 0
        ? {
            key: 'pdf-inspect', documentTypeCode: 'CERTIFICATE', documentTypeName: 'PDF document',
            mandatory: true, acceptedInputFormats: ['PDF'], outputFormat: 'PDF',
            minSizeBytes: null, maxSizeBytes: maxKbNumber * 1000,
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
    if (maxKbTimerRef.current) clearTimeout(maxKbTimerRef.current);
    if (!single || (!info && !report)) return;
    setReport(null);
    const file = single;
    maxKbTimerRef.current = setTimeout(() => {
      if (tabRef.current === 'inspect') void onInspect(file, value);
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
    const forTab = tabRef.current;
    setValidatingAdd(true);
    // The list is about to change: the previous download/message no
    // longer matches it.
    clearOutcome();
    try {
      const accepted: File[] = [];
      const rejected: string[] = [];
      for (const file of picked) {
        const readable = kind === 'pdf' ? await isReadablePdf(file) : await isReadableImage(file);
        if (readable) accepted.push(file);
        else rejected.push(kind === 'pdf'
          ? `${file.name} is not a readable PDF and was not added.`
          : `${file.name} is not a readable JPEG or PNG image and was not added.`);
      }
      if (accepted.length > 0) append(accepted);
      if (rejected.length > 0 && tabRef.current === forTab) setError(rejected.join(' '));
    } finally {
      setValidatingAdd(false);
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="type-h1">PDF Tools</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Everything runs in your browser. Your PDFs are never uploaded. We never make a
          certificate hard to read just to make it smaller — if a size cannot be reached safely,
          the tool tells you.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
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

      {busy && <Spinner label="Working on your PDF. This happens on your device and may take a moment for large files." />}
      {error && <div className="rounded-lg border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{error}</div>}
      {note && <div className="rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm text-brand-900" role="status">{note}</div>}
      {result && (
        <button type="button" className="btn-primary" onClick={() => downloadBlob(result.blob, result.filename)}>
          Download {result.filename} ({formatBytes(result.blob.size)})
        </button>
      )}

      <div className="card space-y-4">
        {tab === 'inspect' && (
          <>
            <div>
              <label className="label" htmlFor="pdf-inspect-max-size-kb">Maximum file size from your notification (KB, optional)</label>
              <input id="pdf-inspect-max-size-kb" type="number" min={1} value={maxKb} onChange={(e) => onMaxKbChange(e.target.value)} className="input w-48" placeholder="e.g. 300" />
            </div>
            <SinglePdfPicker id="pdf-inspect-file" file={single} onPick={(file) => void onInspect(file)} />
            {info && (
              <p className="text-sm text-slate-700">
                Pages: <strong>{info.pageCount}</strong> · Size: <strong>{formatBytes(info.sizeBytes)}</strong>
                {info.title ? ` · Title: ${info.title}` : ''}
              </p>
            )}
            {report && <ValidationResults report={simplifyPdfValidation(report)} />}
          </>
        )}

        {tab === 'images' && (
          <>
            <FileListPicker
              id="pdf-images-files"
              label="Images (in page order)"
              accept="image/jpeg,image/png"
              files={images}
              addLabel="Add image"
              helper={`${images.length} image(s) added. Pages are made in the order shown.`}
              onAdd={(picked) => void onAddFiles(picked, 'image', (files) => setImages((prev) => [...prev, ...files]))}
              onRemove={(index) => { clearOutcome(); setImages((prev) => prev.filter((_, i) => i !== index)); }}
            />
            <button type="button" className="btn-primary" disabled={busy || validatingAdd || images.length === 0}
              onClick={() => void run(async (isCurrent) => {
                const blob = await imagesToPdf(images);
                const pages = (await inspectPdf(blob)).pageCount;
                if (!isCurrent()) return;
                setResult({ blob, filename: 'images-combined.pdf' });
                setNote(`Created a ${pages}-page PDF (${formatBytes(blob.size)}). Use the Download button to save it.`);
              })}>
              {busy ? 'Working…' : 'Create PDF'}
            </button>
          </>
        )}

        {tab === 'merge' && (
          <>
            <FileListPicker
              id="pdf-merge-files"
              label="PDF files (in merge order)"
              accept="application/pdf"
              files={pdfs}
              addLabel="Add PDF"
              helper={pdfs.length === 1
                ? '1 PDF added. Add one more PDF to merge.'
                : `${pdfs.length} PDF(s) added.`}
              onAdd={(picked) => void onAddFiles(picked, 'pdf', (files) => setPdfs((prev) => [...prev, ...files]))}
              onRemove={(index) => { clearOutcome(); setPdfs((prev) => prev.filter((_, i) => i !== index)); }}
            />
            <button type="button" className="btn-primary" disabled={busy || validatingAdd || pdfs.length < 2}
              onClick={() => void run(async (isCurrent) => {
                const blob = await mergePdfs(pdfs);
                const pages = (await inspectPdf(blob)).pageCount;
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
              <label className="label" htmlFor="pdf-split-pages">Pages to extract (e.g. 1-3 or 1,4,6)</label>
              <input id="pdf-split-pages" value={range} onChange={(e) => { clearOutcome(); setRange(e.target.value); }} className="input w-48" />
            </div>
            <button type="button" className="btn-primary" disabled={busy || !single}
              onClick={() => void run(async (isCurrent) => {
                if (!single) return;
                const infoSingle = await inspectPdf(single);
                const indices = parsePageRange(range, infoSingle.pageCount);
                const blob = await extractPages(single, indices);
                await inspectPdf(blob);
                if (!isCurrent()) return;
                setResult({ blob, filename: 'extracted-pages.pdf' });
                setNote(`Extracted ${indices.length} page(s) into a new PDF (${formatBytes(blob.size)}). Use the Download button to save it.`);
              })}>
              {busy ? 'Working…' : 'Extract pages'}
            </button>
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
            <button type="button" className="btn-primary" disabled={busy || !single}
              onClick={() => void run(async (isCurrent) => {
                if (!single) return;
                const blob = await rotatePages(single, angle);
                const pages = (await inspectPdf(blob)).pageCount;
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
              Please note: a browser tool cannot always make a PDF much smaller. This tool re-saves
              your file in a more compact way, which shrinks some PDFs. If your scanned PDF is
              still too large, scan it again at 200 DPI in greyscale, or split it into parts.
              Never make a certificate hard to read just to reach a size.
            </div>
            <SinglePdfPicker id="pdf-compress-file" file={single} onPick={pickSingle} />
            <button type="button" className="btn-primary" disabled={busy || !single}
              onClick={() => void run(async (isCurrent) => {
                if (!single) return;
                const { blob, note: compressNote } = await bestEffortCompress(single);
                if (!isCurrent()) return;
                if (blob.size < single.size) {
                  await inspectPdf(blob);
                  if (!isCurrent()) return;
                  setResult({ blob, filename: 'compressed.pdf' });
                }
                setNote(`${compressNote} Original: ${formatBytes(single.size)} · Result: ${formatBytes(blob.size)}.`);
              })}>
              {busy ? 'Working…' : 'Compress (best effort)'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
