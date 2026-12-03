import { useState } from 'react';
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
  const [spec, setSpec] = useState<DocumentSpec>(() =>
    blankSpec(`custom-${variant}`, config.code, config.name, config.width, config.height),
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="type-h1">{config.title}</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">{config.intro}</p>
      </div>
      <SpecForm initial={spec} onChange={setSpec} />
      <div className="card">
        <ImageTool spec={spec} variant={variant} registerKey={`custom-${variant}`} />
      </div>
    </div>
  );
}
