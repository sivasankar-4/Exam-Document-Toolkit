import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DocumentSpec } from '../types';
import ImageTool, { type ImageToolVariant } from '../components/ImageTool';
import SpecForm, { blankSpec } from '../components/SpecForm';

interface Config {
  title: string;
  intro: string;
  code: string;
  name: string;
  width: number;
  height: number;
}

const CONFIGS: Record<ImageToolVariant, Config> = {
  photo: {
    title: 'Photo Resizer',
    intro: 'Resize your photo to match your exam requirements.',
    code: 'PHOTOGRAPH',
    name: 'Photograph',
    width: 350,
    height: 450,
  },
  signature: {
    title: 'Signature Resizer',
    intro: 'Resize your scanned signature to the exact size your exam requires. You can give it a white background and adjust the contrast.',
    code: 'SIGNATURE',
    name: 'Signature',
    width: 280,
    height: 120,
  },
  thumb: {
    title: 'Thumb Impression Resizer',
    intro: 'Resize your thumb impression to match your exam requirements.',
    code: 'THUMB_IMPRESSION',
    name: 'Thumb Impression',
    width: 240,
    height: 300,
  },
  declaration: {
    title: 'Declaration Resizer',
    intro: 'Resize your scanned handwritten declaration to the exact size your exam requires. You can trim the margins and adjust the brightness and contrast.',
    code: 'DECLARATION',
    name: 'Handwritten Declaration',
    width: 800,
    height: 400,
  },
};

export default function ImageToolPage({ variant, custom = false }: { variant: ImageToolVariant; custom?: boolean }) {
  const config = CONFIGS[variant];
  const [searchParams] = useSearchParams();
  // Optional pre-set from an exam requirements/workspace page: the published
  // size range (in KB, as printed) is filled into the form so the applicant
  // does not have to type it. Dimensions are never pre-set this way — an exam
  // preset is applied only where the official research states the value.
  const preset = searchParams.get('preset');
  const presetMinKb = Number(searchParams.get('minKb'));
  const presetMaxKb = Number(searchParams.get('maxKb'));
  const hasPresetRange = !!preset && Number.isSafeInteger(presetMinKb) && presetMinKb >= 0
    && Number.isSafeInteger(presetMaxKb) && presetMaxKb > 0;
  const [spec, setSpec] = useState<DocumentSpec>(() => {
    const base = blankSpec(`custom-${variant}`, config.code, config.name, config.width, config.height);
    if (!hasPresetRange) return base;
    return {
      ...base,
      minSizeBytes: presetMinKb > 0 ? presetMinKb * 1000 : null,
      maxSizeBytes: presetMaxKb * 1000,
      sourceReference: 'Pre-filled from the exam requirements page (published guidance)',
    };
  });

  return (
    <div className="space-y-5">
      <div>
        {/* Embedded under the Set Image Size Yourself page heading, this
            is a section heading, not a second page H1. */}
        {custom
          ? <h2 className="type-h1">{config.title}</h2>
          : <h1 className="type-h1">{config.title}</h1>}
        <p className="mt-1 max-w-2xl text-sm text-slate-600">{config.intro}</p>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Starting dimensions are {config.width} × {config.height} px. Edit them to match your exam notice;
          these values are not confirmed requirements for any exam.
        </p>
        {hasPresetRange && (
          <p className="card mt-3 max-w-2xl text-sm" role="status">
            We filled in the size range from the exam requirements page ({presetMinKb}–{presetMaxKb} KB,
            as published). The authority has not confirmed the exact byte limits, so use this as a
            guide and check your official notification.
          </p>
        )}
      </div>
      <SpecForm initial={spec} onChange={setSpec} variant={custom ? 'custom' : variant} />
      <div className="card">
        <ImageTool spec={spec} variant={variant} registerKey={`custom-${variant}`} hideDimensionControls />
      </div>
    </div>
  );
}
