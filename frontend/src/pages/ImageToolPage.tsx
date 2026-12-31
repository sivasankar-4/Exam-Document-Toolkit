import { Fragment, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DocumentSpec } from '../types';
import ImageTool, { type ImageToolVariant } from '../components/ImageTool';
import SpecForm, { blankSpec } from '../components/SpecForm';
import ToolSteps from '../components/ToolSteps';
import { useCompactLayout } from '../components/useCompactLayout';
import { ImageExample } from '../components/WorkedExamples';
import { parsePrintedKbBounds, printedSizeRange } from '../modelB/draftProfile';
import { signatureGuide, SignatureRequirements, type SignatureGuide } from '../components/SignatureGuide';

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

function ImageEditor({ variant, custom, preset: linked }: Props & { preset: SizePreset | null }) {
  const config = CONFIGS[variant];
  const compact = useCompactLayout();
  const signature = variant === 'signature' && !custom;
  const [initial, setInitial] = useState<DocumentSpec>(() => {
    const base = blankSpec(`custom-${variant}`, config.code, config.name, config.width, config.height);
    if (!linked) return base;
    return {
      ...base,
      minSizeBytes: linked.minKb * 1000,
      maxSizeBytes: linked.maxKb * 1000,
    };
  });
  const [spec, setSpec] = useState(initial);
  const [linkedName, setLinkedName] = useState<string | null>(null);
  const [guides, setGuides] = useState<SignatureGuide[] | null>(null);
  const [choice, setChoice] = useState<string | null>(null);

  // URL values alone cannot establish published guidance. Only attribute a
  // matching range for this tool, and keep the profiles lazy for direct visits.
  useEffect(() => {
    if (!signature && !linked) return;
    let cancelled = false;
    import('../modelB/profiles').then(({ EXAM_PROFILE_ENTRIES }) => {
      if (cancelled) return;
      const options = signature ? EXAM_PROFILE_ENTRIES.map(signatureGuide).filter((g): g is SignatureGuide => !!g) : [];
      if (signature) setGuides(options);
      if (!linked || linked.minKb <= 0 || linked.maxKb < linked.minKb) return;
      const entry = EXAM_PROFILE_ENTRIES.find((item) => item.toolPreset === linked.id);
      const method = variant === 'photo' ? 'PHOTO' : config.code;
      if (!entry) return;
      if (signature && ['jee-main', 'ibps-po'].includes(entry.slug) && !options.some(g => g.id === linked.id)) return;
      const matches = entry.profile.rules.some((rule) => {
        if (rule.preparationMethod !== method) return false;
        const bounds = parsePrintedKbBounds(printedSizeRange(rule));
        return bounds?.min === linked.minKb && bounds.max === linked.maxKb;
      });
      if (matches) setLinkedName(entry.examName);
    }).catch(() => { if (!cancelled && signature) setGuides([]); });
    return () => { cancelled = true; };
  }, [linked, signature, variant, config.code]);

  const preset = choice === null ? linked : null;
  const examName = preset ? linkedName : null;
  const guide = guides?.find(g => choice === null
    ? examName && g.id === preset?.id && g.min === initial.minSizeBytes && g.max === initial.maxSizeBytes
    : g.id === choice);
  const edited = spec.minSizeBytes !== initial.minSizeBytes || spec.maxSizeBytes !== initial.maxSizeBytes;
  const sizePreset = preset && !guide ? { ...preset, examName, custom: edited || !examName } : undefined;
  function selectExam(id: string) {
    const next = guides?.find(g => g.id === id);
    const settings = { ...spec, minSizeBytes: next?.min ?? null, maxSizeBytes: next?.max ?? null,
      outputFormat: next ? 'JPEG' : spec.outputFormat };
    setChoice(id);
    setInitial(settings);
    setSpec(settings);
  }

  const reminder = variant === 'thumb' || variant === 'declaration';
  const guidance = (
    <Fragment key="guidance">
      <ToolSteps mode="image" />
      {(!compact || !reminder) && <ImageExample kind={variant} />}
    </Fragment>
  );
  // Standalone signatures can pass custom settings but miss the notice.
  // Their download stays local to this editor, independent of exam readiness.
  const editor = (
    <ImageTool key="editor" spec={spec} sizePreset={sizePreset} variant={variant} signatureGuide={guide}
      registerKey={signature ? undefined : `custom-${variant}`} hideDimensionControls pickerFirst={compact}>
      {compact && reminder && <ImageExample kind={variant} />}
      <SpecForm key={choice ?? 'linked'} initial={initial} onChange={setSpec} variant={custom ? 'custom' : variant} showSizeReset={!!(preset || guide) && edited} />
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
        {signature && <div className="mt-2 max-w-lg">
          <label className="label" htmlFor="signature-exam">Exam and year (optional)</label>
          <select id="signature-exam" className="input min-h-[44px] w-full" value={guide?.id ?? (examName ? 'other' : '')}
            onChange={e => selectExam(e.target.value)}>
            <option value="">Custom settings</option>
            {examName && !guide && <option value="other">{examName} · size only</option>}
            {guides?.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          {guides?.length === 0 && <p role="status">Signature guidance unavailable. Check the notice and set your own limits.</p>}
          {guide && <SignatureRequirements guide={guide} custom={edited || spec.outputFormat !== 'JPEG'
            || spec.widthPx !== initial.widthPx || spec.heightPx !== initial.heightPx} />}
        </div>}
        {preset && !guide && (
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
