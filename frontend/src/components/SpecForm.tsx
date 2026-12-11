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

const NOUNS: Record<SpecFormVariant, string | null> = {
  photo: 'photo',
  signature: 'signature',
  thumb: 'thumb impression',
  declaration: 'declaration',
  custom: null,
};

interface Props {
  initial: DocumentSpec;
  onChange: (spec: DocumentSpec) => void;
  variant?: SpecFormVariant;
}

/**
 * Lets the user type the exact rules from their own official notification
 * (dimensions in px, sizes in KB). This is how the tools stay useful for
 * notifications that have not been verified/published yet — the user supplies
 * the specification; nothing is invented by the app.
 */
export default function SpecForm({ initial, onChange, variant = 'custom' }: Props) {
  const noun = NOUNS[variant];
  const idPrefix = `spec-${initial.key}`;
  const [width, setWidth] = useState<string>(initial.widthPx ? String(initial.widthPx) : '');
  const [height, setHeight] = useState<string>(initial.heightPx ? String(initial.heightPx) : '');
  const [minKb, setMinKb] = useState<string>(initial.minSizeBytes ? String(Math.round(initial.minSizeBytes / 1000)) : '');
  const [maxKb, setMaxKb] = useState<string>(initial.maxSizeBytes ? String(Math.round(initial.maxSizeBytes / 1000)) : '');
  const [format, setFormat] = useState<string>(initial.outputFormat ?? 'JPEG');

  function emit(next: Partial<{ width: string; height: string; minKb: string; maxKb: string; format: string }>) {
    const w = next.width ?? width;
    const h = next.height ?? height;
    const mn = next.minKb ?? minKb;
    const mx = next.maxKb ?? maxKb;
    const f = next.format ?? format;
    // Sizes use the toolkit convention 1 KB = 1,000 bytes (Option B), the
    // same convention the exam pages enforce and disclose. Non-positive
    // or non-numeric entries are treated as "not specified", never as a
    // zero-size target.
    const positive = (value: string) => {
      const n = Number(value);
      return value && Number.isFinite(n) && n > 0 ? n : null;
    };
    onChange({
      ...initial,
      widthPx: positive(w),
      heightPx: positive(h),
      minSizeBytes: positive(mn) != null ? positive(mn)! * 1000 : null,
      maxSizeBytes: positive(mx) != null ? positive(mx)! * 1000 : null,
      outputFormat: f,
    });
  }

  return (
    <div className="card">
      <h2 className="font-bold text-brand-900">{HEADINGS[variant]}</h2>
      <p className="mt-1 text-sm text-slate-600">
        {noun
          ? `Enter the ${noun} requirements from your exam notification.`
          : 'Enter the requirements from your exam notification.'}
        {' '}Leave a field empty if your notification does not specify it.
        Sizes are counted as 1 KB = 1,000 bytes, the same convention as the exam pages.
      </p>
      {minKb && maxKb && Number(minKb) > Number(maxKb) && (
        <p className="mt-2 rounded border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-text" role="alert">
          The minimum size is larger than the maximum size. Check the values in your
          notification — no file can satisfy both.
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div>
          <label className="label" htmlFor={`${idPrefix}-width`}>Width (px)</label>
          <input id={`${idPrefix}-width`} type="number" inputMode="numeric" min={1} value={width} className="input"
            onChange={(e) => { setWidth(e.target.value); emit({ width: e.target.value }); }} />
        </div>
        <div>
          <label className="label" htmlFor={`${idPrefix}-height`}>Height (px)</label>
          <input id={`${idPrefix}-height`} type="number" inputMode="numeric" min={1} value={height} className="input"
            onChange={(e) => { setHeight(e.target.value); emit({ height: e.target.value }); }} />
        </div>
        <div>
          <label className="label" htmlFor={`${idPrefix}-min-size-kb`}>Min size (KB)</label>
          <input id={`${idPrefix}-min-size-kb`} type="number" inputMode="numeric" min={0} value={minKb} className="input"
            onChange={(e) => { setMinKb(e.target.value); emit({ minKb: e.target.value }); }} />
        </div>
        <div>
          <label className="label" htmlFor={`${idPrefix}-max-size-kb`}>Max size (KB)</label>
          <input id={`${idPrefix}-max-size-kb`} type="number" inputMode="numeric" min={1} value={maxKb} className="input"
            onChange={(e) => { setMaxKb(e.target.value); emit({ maxKb: e.target.value }); }} />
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
