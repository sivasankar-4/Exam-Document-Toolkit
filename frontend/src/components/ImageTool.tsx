import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { DocumentSpec } from '../types';
import { formatBytes } from '../types';
import {
  DEFAULT_TRANSFORM,
  downloadBlob,
  loadImage,
  processImage,
  renderCropped,
  safeFileName,
  type CropTransform,
} from '../processing/image';
import { detectFormat, validateBlob, type ValidationReport } from '../validation/validate';
import ValidationResults from './ValidationResults';
import { compareSignature, SignatureResult, type SignatureGuide } from './SignatureGuide';
import { imageSizeErrors, validDimension } from './SpecForm';
import { SpecSummary, Spinner } from './ui';
import { useToolkit } from '../state/ToolkitContext';

export type ImageToolVariant = 'photo' | 'signature' | 'thumb' | 'declaration';

const VARIANT_DEFAULTS: Record<ImageToolVariant, { flattenWhite: boolean; showAdjust: boolean; hint: string }> = {
  photo: {
    flattenWhite: false,
    showAdjust: false,
    hint: 'Make sure your face is centred and fully visible.',
  },
  signature: {
    flattenWhite: true,
    showAdjust: true,
    hint: 'Crop closely around your signature. Thin lines stay as they are.',
  },
  thumb: {
    flattenWhite: true,
    showAdjust: true,
    hint: 'Crop around the thumb impression.',
  },
  declaration: {
    flattenWhite: true,
    showAdjust: true,
    hint: 'Crop away extra space around the edges.',
  },
};

const FILE_NOUNS: Record<ImageToolVariant, string> = {
  photo: 'photo',
  signature: 'signature',
  thumb: 'thumb impression',
  declaration: 'declaration',
};

const UPLOAD_LABELS: Record<ImageToolVariant, string> = {
  photo: 'Upload your photo',
  signature: 'Upload your signature',
  thumb: 'Upload your thumb impression',
  declaration: 'Upload your declaration',
};

interface Props {
  spec: DocumentSpec;
  variant: ImageToolVariant;
  /** Attribution changes must not invalidate a prepared file when the range itself is unchanged. */
  sizePreset?: { examName: string | null; minKb: number; maxKb: number; custom: boolean };
  signatureGuide?: SignatureGuide;
  /** When set, the prepared file is registered under this key for the dashboard / download-all. */
  registerKey?: string;
  /**
   * Hide the Output width/height fields when the page already shows a
   * requirements form with Width/Height (the resizer pages), so the same
   * setting never appears twice. The dashboard keeps them: there is no
   * requirements form there.
   */
  hideDimensionControls?: boolean;
  /** Standalone tools keep the same editable requirements when the viewport changes. */
  children?: ReactNode;
  pickerFirst?: boolean;
}

/**
 * Shared image preparation tool: upload → crop (zoom / move / rotate) →
 * exact resize → encode to the required byte range → validate → download.
 * All processing is local to the browser.
 */
export default function ImageTool({ spec, variant, sizePreset, signatureGuide, registerKey, hideDimensionControls = false, children, pickerFirst = false }: Props) {
  const defaults = VARIANT_DEFAULTS[variant];
  const { removePrepared, setPrepared } = useToolkit();
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState('document');
  const [transform, setTransform] = useState<CropTransform>(DEFAULT_TRANSFORM);
  const [brightness, setBrightness] = useState(0);
  const [contrast, setContrast] = useState(0);
  const [flattenWhite, setFlattenWhite] = useState(defaults.flattenWhite);
  const [targetW, setTargetW] = useState<number>(spec.widthPx ?? 350);
  const [targetH, setTargetH] = useState<number>(spec.heightPx ?? 450);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [fileError, setFileError] = useState<{ what: string; expected: string; action: string } | null>(null);
  const [selectedInfo, setSelectedInfo] = useState<string | null>(null);
  const [sourceSize, setSourceSize] = useState<number | null>(null);
  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [report, setReport] = useState<ValidationReport | null>(null);
  const outsideGuide = signatureGuide && report && !compareSignature(signatureGuide, report).matches;
  const previewRef = useRef<HTMLCanvasElement>(null);
  // Monotonic id for file choices: only the last-chosen file may update
  // the tool, however slowly an earlier file finishes loading (FUNC-001).
  const fileRequestRef = useRef(0);
  const originalUrlRef = useRef<string | null>(null);
  // Latest file/settings, refreshed on every render, so prepare() can
  // tell whether anything changed while encoding was in flight and
  // discard a result that no longer matches the screen (FUNC-002).
  const latestRef = useRef({ img, fileName, spec, registerKey, transform, brightness, contrast, flattenWhite, targetW, targetH });
  latestRef.current = { img, fileName, spec, registerKey, transform, brightness, contrast, flattenWhite, targetW, targetH };

  const exactSize = spec.widthPx != null && spec.heightPx != null;
  const sizeErrors = imageSizeErrors(spec.minSizeBytes, spec.maxSizeBytes);
  const validDimensions = validDimension(spec.widthPx) && validDimension(spec.heightPx);
  const summary = sizePreset ? {
    ...spec,
    sourceReference: sizePreset.custom
      ? 'Custom size limits'
      : `Size limits from ${sizePreset.examName} (published guidance)`,
  } : spec;

  // Requirement context stays live: editing the requirements form above
  // (or arriving with an exam preset) moves the output size with it,
  // instead of silently preparing at the dimensions from first mount.
  useEffect(() => {
    if (!validDimensions) return;
    if (spec.widthPx != null && spec.heightPx != null) {
      setTargetW(spec.widthPx);
      setTargetH(spec.heightPx);
    } else if (spec.widthPx != null) {
      // Width only: output is exactly that width, height follows the
      // image's own shape instead of staying at the old size.
      setTargetW(spec.widthPx);
      if (img) {
        setTargetH(Math.max(1, Math.round((spec.widthPx * img.naturalHeight) / img.naturalWidth)));
      }
    } else if (spec.heightPx != null) {
      // Height only: symmetric — exact height, width follows the shape.
      setTargetH(spec.heightPx);
      if (img) {
        setTargetW(Math.max(1, Math.round((spec.heightPx * img.naturalWidth) / img.naturalHeight)));
      }
    } else if (img) {
      const scale = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
      setTargetW(Math.max(1, Math.round(img.naturalWidth * scale)));
      setTargetH(Math.max(1, Math.round(img.naturalHeight * scale)));
    }
  }, [spec.widthPx, spec.heightPx, img, validDimensions]);

  const clearPrepared = useCallback(() => {
    setResult(null);
    setReport(null);
    if (registerKey) removePrepared(registerKey);
  }, [registerKey, removePrepared]);
  useEffect(clearPrepared, [clearPrepared, spec, transform, brightness, contrast, flattenWhite, targetW, targetH]);
  useEffect(() => { setError(null); }, [signatureGuide?.id]);
  // Attribution can arrive or refresh without changing the prepared file.
  useEffect(() => {
    if (result) return () => URL.revokeObjectURL(result.url);
  }, [result]);
  const outFormat: 'JPEG' | 'PNG' = spec.outputFormat?.toUpperCase() === 'PNG' ? 'PNG' : 'JPEG';

  useEffect(() => {
    return () => {
      // Cancel any in-flight file load and release the original preview.
      fileRequestRef.current += 1;
      if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    };
  }, []);

  // Live preview render.
  useEffect(() => {
    if (!img || !previewRef.current) return;
    try {
      const rendered = renderCropped(img, {
        targetWidth: targetW,
        targetHeight: targetH,
        cropAspect: targetW / targetH,
        transform,
        // JPEG has no transparency, so the preview shows the same white
        // background the prepared JPEG will have (FUNC-011).
        flattenWhite: flattenWhite || outFormat === 'JPEG',
        brightness,
        contrast,
      });
      const canvas = previewRef.current;
      canvas.width = rendered.width;
      canvas.height = rendered.height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(rendered, 0, 0);
    } catch {
      // Preview failures surface on Prepare.
    }
  }, [img, targetW, targetH, transform, flattenWhite, brightness, contrast, outFormat, validDimensions, pickerFirst]);

  const MAX_SOURCE_BYTES = 25 * 1024 * 1024;

  function clearImage() {
    fileRequestRef.current += 1;
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    originalUrlRef.current = null;
    setImg(null);
    setOriginalUrl(null);
    setSourceSize(null);
    setError(null);
    setFileError(null);
    setSelectedInfo(null);
    clearPrepared();
  }

  async function onFileChosen(file: File | undefined) {
    if (!file) return;
    // A replacement supersedes the old image even while decoding or if invalid.
    clearImage();
    const requestId = fileRequestRef.current;
    const isCurrent = () => fileRequestRef.current === requestId;
    // Plain-English source checks first (UI spec Screen 06 states): every
    // message says what happened, what was expected, and what to do.
    if (file.size > MAX_SOURCE_BYTES) {
      setFileError({
        what: `The file you chose is ${formatBytes(file.size)}. That is too large for this tool to open safely on a phone.`,
        expected: 'An image smaller than 25 MB.',
        action: 'Use the original photo from your gallery, not a forwarded or edited copy. Or make the image smaller and try again.',
      });
      return;
    }
    try {
      const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      if (!isCurrent()) return;
      const detected = detectFormat(head);
      if (detected === 'UNKNOWN' || detected === 'PDF') {
        setFileError({
          what: detected === 'PDF'
            ? 'The file you chose is a PDF. This tool works with images.'
            : 'This tool could not open your file as an image. It may be damaged, or it may be a type this tool cannot open.',
          expected: `A JPEG or PNG image${spec.acceptedInputFormats?.length ? ` (this document accepts: ${spec.acceptedInputFormats.join(', ')})` : ''}.`,
          action: detected === 'PDF'
            ? 'Use the PDF tools for this file. Or save the page as a JPEG or PNG image first.'
            : 'Choose the original photo or scan (JPEG or PNG) and try again.',
        });
        return;
      }
      const image = await loadImage(file);
      if (!isCurrent()) return;
      const url = URL.createObjectURL(file);
      originalUrlRef.current = url;
      setImg(image);
      setOriginalUrl(url);
      setFileName(file.name.replace(/\.[^.]+$/, ''));
      setSelectedInfo(`${file.name} · ${formatBytes(file.size)} · ${image.naturalWidth} × ${image.naturalHeight} px`);
      setSourceSize(file.size);
      setTransform(DEFAULT_TRANSFORM);
    } catch {
      if (!isCurrent()) return;
      setFileError({
        what: 'The image could not be opened. It may be damaged.',
        expected: 'A JPEG or PNG image that opens normally.',
        action: 'Choose the original file again. Or take the photo or scan again and try once more.',
      });
    }
  }

  async function prepare() {
    if (!img || !validDimensions || sizeErrors.blocked) return;
    // Snapshot the file and settings this run is for. If the user edits
    // a setting or picks another file while encoding, the result no
    // longer matches the screen and is discarded instead of offering a
    // stale Download (or registering it for download-all) (FUNC-002).
    const snapshot = latestRef.current;
    const requestId = fileRequestRef.current;
    const isStale = () => {
      const latest = latestRef.current;
      return (
        fileRequestRef.current !== requestId ||
        latest.img !== snapshot.img ||
        latest.fileName !== snapshot.fileName ||
        latest.spec !== snapshot.spec ||
        latest.registerKey !== snapshot.registerKey ||
        latest.transform !== snapshot.transform ||
        latest.brightness !== snapshot.brightness ||
        latest.contrast !== snapshot.contrast ||
        latest.flattenWhite !== snapshot.flattenWhite ||
        latest.targetW !== snapshot.targetW ||
        latest.targetH !== snapshot.targetH
      );
    };
    setBusy(true);
    setError(null);
    try {
      // Worker path when the browser supports OffscreenCanvas + Worker,
      // with an automatic main-thread fallback inside processImage.
      const encoded = await processImage(
        img,
        {
          targetWidth: targetW,
          targetHeight: targetH,
          cropAspect: targetW / targetH,
          transform,
          flattenWhite,
          brightness,
          contrast,
        },
        outFormat,
        spec.minSizeBytes,
        spec.maxSizeBytes,
      );
      if (isStale()) return;
      const validation = await validateBlob(encoded.blob, spec);
      if (isStale()) return;
      const url = URL.createObjectURL(encoded.blob);
      setResult({ blob: encoded.blob, url });
      setReport(validation);
      const outName = `${safeFileName(fileName)}-${safeFileName(spec.documentTypeName)}.${outFormat === 'PNG' ? 'png' : 'jpg'}`;
      if (registerKey) {
        setPrepared({ specKey: registerKey, fileName: outName, blob: encoded.blob, report: validation });
      }
    } catch (err) {
      if (!isStale()) {
        setError(err instanceof Error ? err.message : 'Processing failed. Try a different image.');
      }
    } finally {
      setBusy(false);
    }
  }

  const downloadName = `${safeFileName(fileName)}-${safeFileName(spec.documentTypeName)}.${outFormat === 'PNG' ? 'png' : 'jpg'}`;

  const limits = validDimensions && !sizeErrors.blocked && <SpecSummary spec={summary} hideEditableFields={hideDimensionControls} />;
  const selected = pickerFirst && !!img;
  const upload = (
    <>
      {!pickerFirst && limits}
      <p className="text-sm text-slate-600">{signatureGuide ? 'Crop closely around your signature.' : defaults.hint}</p>

      <div>
        <span className={pickerFirst ? 'sr-only' : 'label'} id={`file-label-${spec.key}`}>{UPLOAD_LABELS[variant]}</span>
        <div
          className={selected && !dragOver ? 'flex flex-wrap items-center gap-x-3 gap-y-2' : `rounded-card border-2 border-dashed px-4 py-5 text-center transition-colors duration-150 ${
            dragOver ? 'border-primary bg-primary-subtle' : 'border-line-strong bg-subtle'
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void onFileChosen(e.dataTransfer.files?.[0]);
          }}
        >
          {(!pickerFirst || dragOver) && (
            <p className="text-sm text-secondary">
              {dragOver
                ? 'Drop the image here.'
                : `Drop your ${FILE_NOUNS[variant]} here, or pick one from your gallery.`}
            </p>
          )}
          <input
            id={`file-${spec.key}`}
            type="file"
            accept="image/jpeg,image/png"
            className="file-picker-input sr-only"
            aria-describedby={`file-label-${spec.key} file-limits-${spec.key}`}
            onChange={(e) => {
              const file = e.target.files?.[0];
              // Reset so choosing the same file again (retry after an
              // error) still fires onChange.
              e.target.value = '';
              void onFileChosen(file);
            }}
          />
          <label
            htmlFor={`file-${spec.key}`}
            className={`file-picker-label btn-secondary cursor-pointer${pickerFirst ? '' : ' mt-3'}`}
          >
            {selected ? 'Change image' : 'Choose image'}
          </label>
          <p id={`file-limits-${spec.key}`} className={selected ? 'order-last w-full text-xs text-secondary' : 'mt-2 text-xs text-secondary'}>
            JPEG or PNG, up to 25 MB. Your {FILE_NOUNS[variant]} stays on your device.
          </p>
          {selectedInfo && !fileError && (
            <p className={selected ? 'min-w-0 flex-1 break-words text-sm font-medium text-success' : 'mt-2 break-words text-sm font-medium text-success'} role="status">
              {selected ? selectedInfo : '✓ Selected: ' + selectedInfo}
            </p>
          )}
        </div>
      </div>

      {fileError && (
        <div className="rounded border border-danger bg-danger-subtle px-3 py-2 text-sm" role="alert">
          <p className="font-semibold text-danger">✕ This file cannot be used</p>
          <p className="mt-1 text-ink">{fileError.what}</p>
          <p className="mt-1 text-ink"><span className="font-medium">Expected:</span> {fileError.expected}</p>
          <p className="mt-1 text-ink"><span className="font-medium">What to do:</span> {fileError.action}</p>
        </div>
      )}
    </>
  );
  const requirements = <Fragment key="requirements">{children}{pickerFirst && limits}</Fragment>;
  const original = img && (
    <div>
      {!pickerFirst && <p className="label">Before (original)</p>}
      {originalUrl && (
        <div
          className="mx-auto overflow-hidden rounded-lg border border-slate-200"
          style={{
            aspectRatio: `${img.naturalWidth} / ${img.naturalHeight}`,
            width: `min(100%, ${20 * (img.naturalWidth / img.naturalHeight)}rem)`,
          }}
        >
          <img src={originalUrl} alt={`Your original ${FILE_NOUNS[variant]}, before cropping`} className="h-full w-full object-contain" />
        </div>
      )}
      <p className="mt-1 text-xs text-slate-500">{img.naturalWidth} × {img.naturalHeight} px</p>
    </div>
  );
  const crop = (
    <div>
      <p className="label">{pickerFirst
        ? `Crop preview · ${targetW} × ${targetH} px · ${outFormat}`
        : 'After (crop preview)'}</p>
      <div
        className="mx-auto overflow-hidden rounded-lg border border-brand-200 bg-white"
        style={{
          aspectRatio: `${targetW} / ${targetH}`,
          width: `min(100%, ${(pickerFirst ? 12 : 20) * (targetW / targetH)}rem)`,
        }}
      >
        <canvas ref={previewRef} role="img"
          aria-label={`Crop preview of your ${FILE_NOUNS[variant]} at the output size ${targetW} by ${targetH} pixels`}
          className="h-full w-full object-contain" />
      </div>
      {!pickerFirst && <p className="mt-1 text-xs text-slate-500">Output: {targetW} × {targetH} px · {outFormat}</p>}
    </div>
  );
  const sliders = img && (
    <div className={pickerFirst ? 'grid grid-cols-2 gap-x-4 gap-y-1' : 'mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-1'}>
      <div>
        <label className="label" htmlFor={`tool-zoom-${spec.key}`}>Zoom: {transform.zoom.toFixed(2)}×</label>
        <input type="range" id={`tool-zoom-${spec.key}`} aria-label="Zoom" min={1} max={3} step={0.01} value={transform.zoom} className="w-full"
          onChange={(e) => setTransform({ ...transform, zoom: Number(e.target.value) })} />
      </div>
      <div>
        <label className="label" htmlFor={`tool-rotation-${spec.key}`}>Rotation: {transform.rotationDeg}°</label>
        <input type="range" id={`tool-rotation-${spec.key}`} aria-label="Rotation" min={-45} max={45} step={1} value={transform.rotationDeg} className="w-full"
          onChange={(e) => setTransform({ ...transform, rotationDeg: Number(e.target.value) })} />
      </div>
      <div>
        <label className="label" htmlFor={`tool-move-x-${spec.key}`}>Move left / right</label>
        <input type="range" id={`tool-move-x-${spec.key}`} aria-label="Move left / right" min={-Math.round(img.naturalWidth / 2)} max={Math.round(img.naturalWidth / 2)} step={1}
          value={transform.offsetX} className="w-full"
          onChange={(e) => setTransform({ ...transform, offsetX: Number(e.target.value) })} />
      </div>
      <div>
        <label className="label" htmlFor={`tool-move-y-${spec.key}`}>Move up / down</label>
        <input type="range" id={`tool-move-y-${spec.key}`} aria-label="Move up / down" min={-Math.round(img.naturalHeight / 2)} max={Math.round(img.naturalHeight / 2)} step={1}
          value={transform.offsetY} className="w-full"
          onChange={(e) => setTransform({ ...transform, offsetY: Number(e.target.value) })} />
      </div>
      {defaults.showAdjust && (
        <>
          <div>
            <label className="label" htmlFor={`tool-brightness-${spec.key}`}>Brightness: {brightness}</label>
            <input type="range" id={`tool-brightness-${spec.key}`} aria-label="Brightness" min={-60} max={60} step={1} value={brightness} className="w-full"
              onChange={(e) => setBrightness(Number(e.target.value))} />
          </div>
          <div>
            <label className="label" htmlFor={`tool-contrast-${spec.key}`}>Contrast: {contrast}</label>
            <input type="range" id={`tool-contrast-${spec.key}`} aria-label="Contrast" min={-60} max={60} step={1} value={contrast} className="w-full"
              onChange={(e) => setContrast(Number(e.target.value))} />
          </div>
        </>
      )}
    </div>
  );
  const editActions = (
    <>
      <button
        type="button"
        className="btn-ghost"
        disabled={busy}
        onClick={() => {
          setTransform(DEFAULT_TRANSFORM);
          setBrightness(0);
          setContrast(0);
          setFlattenWhite(defaults.flattenWhite);
          clearPrepared();
        }}
      >
        Reset edits
      </button>
      <button
        type="button"
        className="btn-ghost"
        disabled={busy}
        onClick={clearImage}
      >
        Remove image
      </button>
    </>
  );

  const picker = (
    <div key="picker" className={selected ? 'card space-y-2' : children ? 'card space-y-4' : 'space-y-4'}>
      {upload}
      {selected && (validDimensions ? (
        <>
          {crop}
          {sliders}
          <div className="flex flex-wrap justify-between">{editActions}</div>
          <details key={originalUrl}>
            <summary className="list-item cursor-pointer py-3 font-semibold text-primary">Compare original</summary>
            {original}
          </details>
        </>
      ) : (
        <p className="text-sm text-danger" role="alert">
          Check Width and Height below to restore the preview. Enter positive whole pixels or leave the fields blank.
        </p>
      ))}
    </div>
  );
  const editor = (
    <div className={children ? 'card space-y-4' : 'space-y-4'}>
      {error && (
        <div className="rounded border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{error}</div>
      )}

      {!pickerFirst && img && !validDimensions && (
        <p className="text-sm text-danger" role="alert">Correct the dimensions above to preview and prepare your image.</p>
      )}
      {img && validDimensions && (
        <>
          {!pickerFirst && (
            <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {original}
                {crop}
              </div>
              <details open className="mt-4 lg:mt-0">
                <summary className="cursor-pointer rounded bg-primary-subtle px-3 py-2.5 text-sm font-semibold text-navy lg:hidden">
                  Editing controls - show or hide
                </summary>
                {sliders}
              </details>
            </div>
          )}

          <div className="flex flex-wrap items-end gap-3">
            {!hideDimensionControls && (
            <>
            <div>
              <label className="label" htmlFor={`tool-out-w-${spec.key}`}>Output width (px)</label>
              <input id={`tool-out-w-${spec.key}`} type="number" min={1} max={8000} value={targetW} disabled={exactSize} className="input w-32"
                onChange={(e) => setTargetW(Math.max(1, Number(e.target.value) || 1))} />
            </div>
            <div>
              <label className="label" htmlFor={`tool-out-h-${spec.key}`}>Output height (px)</label>
              <input id={`tool-out-h-${spec.key}`} type="number" min={1} max={8000} value={targetH} disabled={exactSize} className="input w-32"
                onChange={(e) => setTargetH(Math.max(1, Number(e.target.value) || 1))} />
            </div>
            </>
            )}
            {variant !== 'photo' && (
              <label className="flex items-center gap-2 pb-3 text-sm text-slate-700">
                <input type="checkbox" checked={flattenWhite} onChange={(e) => setFlattenWhite(e.target.checked)} />
                White background
              </label>
            )}
            <button type="button" className="btn-primary" disabled={busy || sizeErrors.blocked} onClick={() => void prepare()}>
              {busy ? <Spinner label="Preparing your file…" /> : 'Prepare file'}
            </button>
            {!pickerFirst && editActions}
            {result && (
              <button type="button" className="btn-secondary" onClick={() => downloadBlob(result.blob, downloadName)}>
                {report?.overall === 'FAIL' || outsideGuide ? 'Download anyway' : 'Download'} ({formatBytes(result.blob.size)})
              </button>
            )}
          </div>

          {sizeErrors.blocked && (
            <p className="text-sm text-danger">
              {sizeErrors.conflict ? 'Minimum size exceeds maximum size.' : 'Check the file size limits above.'}
            </p>
          )}
          {signatureGuide && report && result && (
            <SignatureResult guide={signatureGuide} report={report} url={result.url}
              originalPixels={img.naturalWidth * img.naturalHeight} />
          )}
          {!signatureGuide && report && report.widthPx != null && report.heightPx != null && (
            <p className="text-sm font-semibold" role="status">
              Prepared image: {report.widthPx} × {report.heightPx} px
            </p>
          )}
          {result && sourceSize != null && result.blob.size > sourceSize && (
            <p className="text-sm text-secondary" role="status">
              This file is larger than your original ({formatBytes(result.blob.size)}).
            </p>
          )}
          {report && sizePreset?.custom && sizePreset.examName &&
            (report.sizeBytes < sizePreset.minKb * 1000 || report.sizeBytes > sizePreset.maxKb * 1000) && (
            <p className="rounded border border-warning bg-warning-subtle p-3 text-sm text-warning-text" role="status">
              This file is outside the {sizePreset.examName} preset ({sizePreset.minKb}–{sizePreset.maxKb} KB).
              The size check uses your custom limits.
            </p>
          )}
          {report?.overall === 'FAIL' && <p role="alert" className="text-sm text-danger">This file does not meet the selected requirements. You can download a copy, but fix the failed checks before submitting.</p>}
          {report && <ValidationResults report={report} expandable settingsOnly={!!signatureGuide} />}
        </>
      )}
    </div>
  );

  // Move the keyed elements in DOM order so Tab follows the visible flow
  // without losing a selected file or partially entered limits on rotation.
  return (
    <div className={children ? 'space-y-5' : 'space-y-4'}>
      {pickerFirst ? [picker, requirements] : [requirements, picker]}
      {((img && (!pickerFirst || validDimensions)) || error) && editor}
    </div>
  );
}
