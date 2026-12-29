import { Fragment, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DocumentSpec } from '../types';
import ImageTool, { type ImageToolVariant } from '../components/ImageTool';
import SpecForm, { blankSpec } from '../components/SpecForm';
import ToolSteps from '../components/ToolSteps';
import { useCompactLayout } from '../components/useCompactLayout';
import { ImageExample } from '../components/WorkedExamples';
import { parsePrintedKbBounds, printedSizeRange } from '../modelB/draftProfile';

interface Config {
  title: string;
  intro?: string;
  code: string;
  name: string;
  width: number;
  height: number;
}

const CONFIGS: Record<ImageToolVariant, Config> = {
  photo: {
    title: 'Photo Resizer',
    code: 'PHOTOGRAPH',
    name: 'Photograph',
    width: 350,
    height: 450,
  },
  signature: {
    title: 'Signature Resizer',
    intro: 'You can give your signature a white background and adjust the contrast.',
    code: 'SIGNATURE',
    name: 'Signature',
    width: 280,
    height: 120,
  },
  thumb: {
    title: 'Thumb Impression Resizer',
    code: 'THUMB_IMPRESSION',
    name: 'Thumb Impression',
    width: 240,
    height: 300,
  },
  declaration: {
    title: 'Declaration Resizer',
    intro: 'You can trim the margins of your handwritten declaration and adjust the brightness and contrast.',
    code: 'DECLARATION',
    name: 'Handwritten Declaration',
    width: 800,
    height: 400,
  },
};

interface Props {
  variant: ImageToolVariant;
  custom?: boolean;
}

interface SizePreset {
  id: string;
  minKb: number;
  maxKb: number;
}

export default function ImageToolPage(props: Props) {
  const [searchParams] = useSearchParams();
  const id = searchParams.get('preset');
  const minKb = Number(searchParams.get('minKb'));
  const maxKb = Number(searchParams.get('maxKb'));
  // Keep explicit zero/negative bounds visible so the same form validation
  // blocks them. A missing pair does not supply a preset.
  const preset = id && searchParams.get('minKb')?.trim() && searchParams.get('maxKb')?.trim()
    && Number.isSafeInteger(minKb) && Number.isSafeInteger(maxKb)
    ? { id, minKb, maxKb } : null;
  // A different tool or link starts a fresh form, including Back/Forward.
  return <ImageEditor key={`${props.variant}:${id}:${minKb}:${maxKb}`} {...props} preset={preset} />;
}

function ImageEditor({ variant, custom, preset }: Props & { preset: SizePreset | null }) {
  const config = CONFIGS[variant];
  const compact = useCompactLayout();
  const [initial] = useState<DocumentSpec>(() => {
    const base = blankSpec(`custom-${variant}`, config.code, config.name, config.width, config.height);
    if (!preset) return base;
    return {
      ...base,
      minSizeBytes: preset.minKb * 1000,
      maxSizeBytes: preset.maxKb * 1000,
    };
  });
  const [spec, setSpec] = useState(initial);
  const [examName, setExamName] = useState<string | null>(null);

  // URL values alone cannot establish published guidance. Only attribute a
  // matching range for this tool, and keep the profiles lazy for direct visits.
  useEffect(() => {
    if (!preset || preset.minKb <= 0 || preset.maxKb < preset.minKb) return;
    let cancelled = false;
    import('../modelB/profiles').then(({ EXAM_PROFILE_ENTRIES }) => {
      const entry = EXAM_PROFILE_ENTRIES.find((item) => item.toolPreset === preset.id);
      const method = variant === 'photo' ? 'PHOTO' : config.code;
      if (!entry || cancelled) return;
      const matches = entry.profile.rules.some((rule) => {
        if (rule.preparationMethod !== method) return false;
        const bounds = parsePrintedKbBounds(printedSizeRange(rule));
        return bounds?.min === preset.minKb && bounds.max === preset.maxKb;
      });
      if (matches) setExamName(entry.examName);
    }).catch(() => { /* Unavailable guidance leaves the limits labelled custom. */ });
    return () => { cancelled = true; };
  }, [preset, variant, config.code]);

  const edited = spec.minSizeBytes !== initial.minSizeBytes || spec.maxSizeBytes !== initial.maxSizeBytes;
  const sizePreset = preset ? { ...preset, examName, custom: edited || !examName } : undefined;

  const reminder = variant === 'thumb' || variant === 'declaration';
  const guidance = (
    <Fragment key="guidance">
      <ToolSteps mode="image" />
      {(!compact || !reminder) && <ImageExample kind={variant} />}
    </Fragment>
  );
  const editor = (
    <ImageTool key="editor" spec={spec} sizePreset={sizePreset} variant={variant}
      registerKey={`custom-${variant}`} hideDimensionControls pickerFirst={compact}>
      {compact && reminder && <ImageExample kind={variant} />}
      <SpecForm initial={initial} onChange={setSpec} variant={custom ? 'custom' : variant} showSizeReset={!!preset && edited} />
    </ImageTool>
  );

  return (
    <div className="space-y-5">
      <div>
        {!custom && <h1 className="type-h1">{config.title}</h1>}
        {!custom && config.intro && <p className="mt-1 max-w-2xl text-sm text-slate-600">{config.intro}</p>}
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          Starting dimensions are examples. Check your exam notice before preparing.
        </p>
        {preset && (
          <p className="card mt-3 max-w-2xl text-sm" role="status">
            {examName
              ? `The ${examName} preset is ${preset.minKb}–${preset.maxKb} KB. The exact byte limits are unconfirmed.`
              : `The link supplied ${preset.minKb}–${preset.maxKb} KB. These limits are unverified.`}

          </p>
        )}
      </div>
      {compact ? [editor, guidance] : [guidance, editor]}
    </div>
  );
}
