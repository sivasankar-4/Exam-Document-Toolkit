import { useState } from 'react';
import type { DocumentSpec } from '../types';
import type { ImageToolVariant } from './ImageTool';

export type SpecFormVariant = ImageToolVariant | 'custom';

const HEADINGS: Record<SpecFormVariant, string> = {
  photo: 'Photo requirements',
  signature: 'Signature requirements',
  thumb: 'Thumb impression requirements',
  declaration: 'Declaration requirements',
  custom: 'Your requirements',
};

interface Props {
  initial: DocumentSpec;
  onChange: (spec: DocumentSpec) => void;
  variant?: SpecFormVariant;
  showSizeReset?: boolean;
}

// Only a blank input means that the dimension is unspecified. Preserve bad
// values until corrected so the tool cannot infer a size and report a PASS.
function dimension(value: string): number | null {
  return value === '' ? null : Number(value);
}

export function validDimension(value: number | null): boolean {
  return value === null || (Number.isSafeInteger(value) && value > 0);
}

// Only a blank removes a bound. Shift the decimal before parsing so
// 1.001 KB is exactly 1001 bytes, even at an inclusive maximum.
function sizeBytes(input: string): number | null {
  const value = input.trim();
  if (!value) return null;
  return /^(?:\d+\.?\d*|\.\d+)$/.test(value) ? Number(value + 'e3') : NaN;
}

export function imageSizeErrors(min: number | null, max: number | null) {
  const invalid = (value: number | null) => value !== null && (!Number.isSafeInteger(value) || value <= 0);
  const minInvalid = invalid(min);
  const maxInvalid = invalid(max);
  const conflict = !minInvalid && !maxInvalid && min !== null && max !== null && min > max;
  return { minInvalid, maxInvalid, conflict, blocked: minInvalid || maxInvalid || conflict };
}

/**
 * Lets the user type the exact rules from their own official notification
 * (dimensions in px, sizes in KB). This is how the tools stay useful for
 * notifications that have not been verified/published yet — the user supplies
 * the specification; nothing is invented by the app.
 */
export default function SpecForm({ initial, onChange, variant = 'custom', showSizeReset }: Props) {
  const idPrefix = `spec-${initial.key}`;
  const [width, setWidth] = useState(String(initial.widthPx ?? ''));
  const [height, setHeight] = useState(String(initial.heightPx ?? ''));
  const widthInvalid = !validDimension(dimension(width));
  const heightInvalid = !validDimension(dimension(height));
  const initialMin = initial.minSizeBytes != null ? String(initial.minSizeBytes / 1000) : '';
  const initialMax = initial.maxSizeBytes != null ? String(initial.maxSizeBytes / 1000) : '';
  const [minKb, setMinKb] = useState(initialMin);
  const [maxKb, setMaxKb] = useState(initialMax);
  const { minInvalid, maxInvalid, conflict } = imageSizeErrors(sizeBytes(minKb), sizeBytes(maxKb));
  const [format, setFormat] = useState<string>(initial.outputFormat ?? 'JPEG');

  function emit(next: Partial<{ width: string; height: string; minKb: string; maxKb: string; format: string }>) {
    const w = next.width ?? width;
    const h = next.height ?? height;
    const mn = next.minKb ?? minKb;
    const mx = next.maxKb ?? maxKb;
    const f = next.format ?? format;
    onChange({
      ...initial,
      widthPx: dimension(w),
      heightPx: dimension(h),
      minSizeBytes: sizeBytes(mn),
      maxSizeBytes: sizeBytes(mx),
      outputFormat: f,
    });
  }

  return (
    <div className="card">
      <h2 className="font-bold text-brand-900">{HEADINGS[variant]}</h2>
      <p className="mt-1 text-sm text-slate-600">
        Leave unspecified fields blank. Set one dimension to keep the image proportions.
        {variant !== 'custom' && ' 1 KB = 1,000 bytes.'}
      </p>
      {conflict && (
        <p id={idPrefix + '-range-error'} className="mt-2 text-sm text-danger" role="alert">
          The minimum size is larger than the maximum size. Correct the limits before preparing.
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div>
          <label className="label" htmlFor={`${idPrefix}-width`}>Width (px)</label>
          <input id={`${idPrefix}-width`} type="number" inputMode="numeric" min={1} value={width} className="input"
            aria-invalid={widthInvalid} aria-describedby={widthInvalid ? `${idPrefix}-width-error` : undefined}
            onChange={(e) => { setWidth(e.target.value); emit({ width: e.target.value }); }} />
          {widthInvalid && (
            <p id={`${idPrefix}-width-error`} className="mt-1 text-sm text-danger" role="alert">
              Enter a whole number greater than zero for width, or leave it blank.
            </p>
          )}
        </div>
        <div>
          <label className="label" htmlFor={`${idPrefix}-height`}>Height (px)</label>
          <input id={`${idPrefix}-height`} type="number" inputMode="numeric" min={1} value={height} className="input"
            aria-invalid={heightInvalid} aria-describedby={heightInvalid ? `${idPrefix}-height-error` : undefined}
            onChange={(e) => { setHeight(e.target.value); emit({ height: e.target.value }); }} />
          {heightInvalid && (
            <p id={`${idPrefix}-height-error`} className="mt-1 text-sm text-danger" role="alert">
              Enter a whole number greater than zero for height, or leave it blank.
            </p>
          )}
        </div>
        <div>
          <label className="label" htmlFor={`${idPrefix}-min-size-kb`}>Min size (KB)</label>
          <input id={`${idPrefix}-min-size-kb`} type="text" inputMode="decimal" value={minKb} className="input"
            aria-invalid={minInvalid || conflict}
            aria-describedby={conflict ? idPrefix + '-range-error' : minInvalid ? idPrefix + '-min-error' : undefined}
            onChange={(e) => { setMinKb(e.target.value); emit({ minKb: e.target.value }); }} />
          {minInvalid && (
            <p id={idPrefix + '-min-error'} className="mt-1 text-sm text-danger" role="alert">
              Enter a positive size in KB with up to three decimal places, or leave it blank.
            </p>
          )}
        </div>
        <div>
          <label className="label" htmlFor={`${idPrefix}-max-size-kb`}>Max size (KB)</label>
          <input id={`${idPrefix}-max-size-kb`} type="text" inputMode="decimal" value={maxKb} className="input"
            aria-invalid={maxInvalid || conflict}
            aria-describedby={conflict ? idPrefix + '-range-error' : maxInvalid ? idPrefix + '-max-error' : undefined}
            onChange={(e) => { setMaxKb(e.target.value); emit({ maxKb: e.target.value }); }} />
          {maxInvalid && (
            <p id={idPrefix + '-max-error'} className="mt-1 text-sm text-danger" role="alert">
              Enter a positive size in KB with up to three decimal places, or leave it blank.
            </p>
          )}
        </div>
        <div>
          <label className="label" htmlFor={`${idPrefix}-format`}>Format</label>
          <select id={`${idPrefix}-format`} value={format} className="input"
            onChange={(e) => { setFormat(e.target.value); emit({ format: e.target.value }); }}>
            <option value="JPEG">JPEG</option>
            <option value="PNG">PNG</option>
          </select>
        </div>
      </div>
      {showSizeReset && (
        <button type="button" className="btn-ghost mt-2" onClick={() => {
          setMinKb(initialMin);
          setMaxKb(initialMax);
          emit({ minKb: initialMin, maxKb: initialMax });
        }}>
          Reset size limits
        </button>
      )}
    </div>
  );
}

export function blankSpec(key: string, code: string, name: string, widthPx: number, heightPx: number): DocumentSpec {
  return {
    key,
    documentTypeCode: code,
    documentTypeName: name,
    mandatory: true,
    acceptedInputFormats: ['JPEG', 'PNG'],
    outputFormat: 'JPEG',
    minSizeBytes: null,
    maxSizeBytes: null,
    widthPx,
    heightPx,
    minWidthPx: null,
    maxWidthPx: null,
    minHeightPx: null,
    maxHeightPx: null,
    aspectRatio: null,
    backgroundRule: null,
    additionalInstructions: null,
    sourceReference: 'Entered by you from your notification',
    needsReview: false,
  };
}
