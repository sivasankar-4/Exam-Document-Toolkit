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
    title: 'Photo Maker',
    intro: 'Prepare a passport-style photograph to the exact pixels and file size your notification requires. The starting size below is a common default — change it to match your notification.',
    code: 'PHOTOGRAPH',
    name: 'Photograph',
    width: 350,
    height: 450,
  },
  signature: {
    title: 'Signature Maker',
    intro: 'Prepare a scanned signature: white background, contrast control, exact pixels and file size. Your signature is never redrawn or reshaped.',
    code: 'SIGNATURE',
    name: 'Signature',
    width: 280,
    height: 120,
  },
  thumb: {
    title: 'Thumb Impression Maker',
    intro: 'Prepare a thumb impression image to specification. The impression is never altered or generated.',
    code: 'THUMB_IMPRESSION',
    name: 'Thumb Impression',
    width: 240,
    height: 300,
  },
  declaration: {
    title: 'Handwritten Declaration Maker',
    intro: 'Prepare a scanned handwritten declaration: trim margins, adjust brightness and contrast, exact pixels and file size. The content is never altered.',
    code: 'DECLARATION',
    name: 'Handwritten Declaration',
    width: 800,
    height: 400,
  },
};

export default function ImageToolPage({ variant }: { variant: ImageToolVariant }) {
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
      minSizeBytes: presetMinKb > 0 ? presetMinKb * 1024 : null,
      maxSizeBytes: presetMaxKb * 1024,
      sourceReference: 'Pre-filled from the exam requirements page (published guidance)',
    };
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="type-h1">{config.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">{config.intro}</p>
        {hasPresetRange && (
          <p className="card mt-3 max-w-2xl text-sm" role="status">
            Size range pre-filled from the exam requirements page ({presetMinKb}–{presetMaxKb} KB,
            as published). The authority has not confirmed the exact byte limits — treat this as
            guidance and check your official notification. Width and height below are this
            tool&apos;s common starting size, not an official exam value.
          </p>
        )}
      </div>
      <SpecForm initial={spec} onChange={setSpec} />
      <div className="card">
        <ImageTool spec={spec} variant={variant} registerKey={`custom-${variant}`} />
      </div>
    </div>
  );
}
