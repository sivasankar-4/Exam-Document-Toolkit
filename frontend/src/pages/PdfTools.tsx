import { useEffect, useState, type ComponentType } from 'react';
import {
  bestEffortCompress,
  extractPages,
  imagesToPdf,
  inspectPdf,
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

export default function PdfTools() {
  const [tab, setTab] = useState<Tab>('inspect');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [result, setResult] = useState<{ blob: Blob; filename: string } | null>(null);

  // inspect
  const [info, setInfo] = useState<PdfInfo | null>(null);
  const [inspectedKey, setInspectedKey] = useState<string | null>(null);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const [maxKb, setMaxKb] = useState('');

  // multi-file ops
  const [images, setImages] = useState<File[]>([]);
  const [pdfs, setPdfs] = useState<File[]>([]);

  // single-file ops
  const [single, setSingle] = useState<File | null>(null);
  const [range, setRange] = useState('1');
  const [angle, setAngle] = useState<90 | 180 | 270>(90);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNote(null);
    setResult(null);
    try {
      await fn();
    } catch (err) {
      setResult(null);
      console.error('PDF operation failed:', err);
      setError(
        err instanceof Error && (err.message.startsWith('This PDF could not be opened') || err.message.startsWith('Enter a page range') || err.message.startsWith('Invalid page range') || err.message.startsWith('Pages must be') || err.message.includes('could not be opened'))
          ? err.message
          : 'The operation failed. Please try again with the original PDF file.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function onInspect(file: File | undefined) {
    if (!file) return;
    setSingle(file);
    setInspectedKey(`${file.name}:${file.size}:${file.lastModified}`);
    await run(async () => {
      const pdfInfo = await inspectPdf(file);
      setInfo(pdfInfo);
      const spec: DocumentSpec | null = maxKb
        ? {
            key: 'pdf-inspect', documentTypeCode: 'CERTIFICATE', documentTypeName: 'PDF document',
            mandatory: true, acceptedInputFormats: ['PDF'], outputFormat: 'PDF',
            minSizeBytes: null, maxSizeBytes: Number(maxKb) * 1000,
            widthPx: null, heightPx: null, minWidthPx: null, maxWidthPx: null,
            minHeightPx: null, maxHeightPx: null, aspectRatio: null, backgroundRule: null,
            additionalInstructions: null, sourceReference: 'Entered by you', needsReview: false,
          }
        : null;
      setReport(await validateBlob(file, spec));
    });
  }

  useEffect(() => {
    if (tab === 'inspect' && single
      && inspectedKey !== `${single.name}:${single.size}:${single.lastModified}`) {
      void onInspect(single);
    }
    if (tab === 'merge' && pdfs.length === 0 && single) {
      setPdfs([single]);
    }
    // onInspect is stable enough for this reuse check; re-running on its
    // identity would loop through run()'s state resets.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, single, inspectedKey, pdfs.length]);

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
            onClick={() => { setTab(t.id); setError(null); setNote(null); setResult(null); }}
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
              <input id="pdf-inspect-max-size-kb" type="number" min={1} value={maxKb} onChange={(e) => setMaxKb(e.target.value)} className="input w-48" placeholder="e.g. 300" />
            </div>
            <div>
              <label className="label" htmlFor="pdf-inspect-file">PDF file</label>
              <input id="pdf-inspect-file" type="file" accept="application/pdf" className="input" onChange={(e) => void onInspect(e.target.files?.[0])} />
              {single && <p className="mt-1 text-sm text-secondary" role="status">Selected: {single.name}</p>}
            </div>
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
            <div>
              <label className="label" htmlFor="pdf-images-files">Images (in page order)</label>
              <input id="pdf-images-files" type="file" accept="image/jpeg,image/png" multiple className="input"
                onChange={(e) => setImages(fileList(e.target.files))} />
              <p className="mt-1 text-xs text-slate-500">{images.length} image(s) selected. Pages are made in the order shown. Choose the files again to change the order.</p>
            </div>
            <button type="button" className="btn-primary" disabled={busy || images.length === 0}
              onClick={() => void run(async () => {
                const blob = await imagesToPdf(images);
                const pages = (await inspectPdf(blob)).pageCount;
                setResult({ blob, filename: 'images-combined.pdf' });
                setNote(`Created a ${pages}-page PDF (${formatBytes(blob.size)}). Use the Download button below to save it.`);
              })}>
              {busy ? 'Working…' : 'Create PDF'}
            </button>
          </>
        )}

        {tab === 'merge' && (
          <>
            <div>
              <label className="label" htmlFor="pdf-merge-files">PDF files (in merge order)</label>
              <input id="pdf-merge-files" type="file" accept="application/pdf" multiple className="input"
                onChange={(e) => setPdfs(fileList(e.target.files))} />
              <p className="mt-1 text-xs text-slate-500">{pdfs.length} PDF(s) selected.</p>
            </div>
            <button type="button" className="btn-primary" disabled={busy || pdfs.length < 2}
              onClick={() => void run(async () => {
                const blob = await mergePdfs(pdfs);
                const pages = (await inspectPdf(blob)).pageCount;
                setResult({ blob, filename: 'merged.pdf' });
                setNote(`Merged into one ${pages}-page PDF (${formatBytes(blob.size)}). Use the Download button below to save it.`);
              })}>
              {busy ? 'Working…' : 'Merge PDFs'}
            </button>
          </>
        )}

        {tab === 'split' && (
          <>
            <div>
              <label className="label" htmlFor="pdf-split-file">PDF file</label>
              <input id="pdf-split-file" type="file" accept="application/pdf" className="input"
                onChange={(e) => setSingle(e.target.files?.[0] ?? null)} />
              {single && <p className="mt-1 text-sm text-secondary" role="status">Selected: {single.name}</p>}
            </div>
            <div>
              <label className="label" htmlFor="pdf-split-pages">Pages to extract (e.g. 1-3 or 1,4,6)</label>
              <input id="pdf-split-pages" value={range} onChange={(e) => setRange(e.target.value)} className="input w-48" />
            </div>
            <button type="button" className="btn-primary" disabled={busy || !single}
              onClick={() => void run(async () => {
                if (!single) return;
                const infoSingle = await inspectPdf(single);
                const indices = parsePageRange(range, infoSingle.pageCount);
                const blob = await extractPages(single, indices);
                await inspectPdf(blob);
                setResult({ blob, filename: 'extracted-pages.pdf' });
                setNote(`Extracted ${indices.length} page(s) into a new PDF (${formatBytes(blob.size)}). Use the Download button below to save it.`);
              })}>
              {busy ? 'Working…' : 'Extract pages'}
            </button>
          </>
        )}

        {tab === 'rotate' && (
          <>
            <div>
              <label className="label" htmlFor="pdf-rotate-file">PDF file</label>
              <input id="pdf-rotate-file" type="file" accept="application/pdf" className="input"
                onChange={(e) => setSingle(e.target.files?.[0] ?? null)} />
              {single && <p className="mt-1 text-sm text-secondary" role="status">Selected: {single.name}</p>}
            </div>
            <div>
              <label className="label" htmlFor="pdf-rotate-angle">Rotate all pages by</label>
              <select id="pdf-rotate-angle" value={angle} onChange={(e) => setAngle(Number(e.target.value) as 90 | 180 | 270)} className="input w-48">
                <option value={90}>90° clockwise</option>
                <option value={180}>180°</option>
                <option value={270}>270° clockwise</option>
              </select>
            </div>
            <button type="button" className="btn-primary" disabled={busy || !single}
              onClick={() => void run(async () => {
                if (!single) return;
                const blob = await rotatePages(single, angle);
                const pages = (await inspectPdf(blob)).pageCount;
                setResult({ blob, filename: 'rotated.pdf' });
                setNote(`Rotated all ${pages} page(s) by ${angle}° (${formatBytes(blob.size)}). Use the Download button below to save it.`);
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
            <div>
              <label className="label" htmlFor="pdf-compress-file">PDF file</label>
              <input id="pdf-compress-file" type="file" accept="application/pdf" className="input"
                onChange={(e) => setSingle(e.target.files?.[0] ?? null)} />
              {single && <p className="mt-1 text-sm text-secondary" role="status">Selected: {single.name}</p>}
            </div>
            <button type="button" className="btn-primary" disabled={busy || !single}
              onClick={() => void run(async () => {
                if (!single) return;
                const { blob, note: compressNote } = await bestEffortCompress(single);
                if (blob.size < single.size) {
                  await inspectPdf(blob);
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
