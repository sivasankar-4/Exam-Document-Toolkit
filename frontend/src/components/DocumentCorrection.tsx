import { useEffect, useRef, useState } from 'react';
import { CorrectionLimitError, correctionPlan, prepareCorrection } from '../modelB/correction';
import type { MachineResults } from '../modelB/policy';
import { formatBytes } from '../types';

type Candidate = Awaited<ReturnType<typeof prepareCorrection>>;

export default function DocumentCorrection({ file, validation, spec, onApply }: {
  file: File;
  validation: MachineResults;
  spec: string;
  onApply: (copy: File, checked: MachineResults) => void;
}) {
  const { rule } = validation;
  const plan = correctionPlan(rule, file, validation);
  const [candidate, setCandidate] = useState<Candidate>();
  const [url, setUrl] = useState('');
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const job = useRef<AbortController>();
  const action = useRef<HTMLButtonElement>(null);
  useEffect(() => () => job.current?.abort(), [file, rule]);
  useEffect(() => {
    if (!candidate?.passed) return;
    const next = URL.createObjectURL(candidate.copy);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [candidate]);

  if (!plan) return null;
  const pdf = plan.format === 'PDF';
  const advice = (size: number) => pdf ? 'Try a smaller, legible PDF scan.'
    : plan.min !== null && size < plan.min ? 'Choose a clearer, higher-resolution original. No padding is added.'
      : 'Try a smaller original or adjust the dimensions in the resizer if allowed.';

  function discard() {
    job.current?.abort();
    job.current = undefined;
    setCandidate(undefined);
    setUrl('');
    setProgress('');
    setError('');
    action.current?.focus();
  }

  async function prepare() {
    if (!plan || job.current) return;
    const controller = new AbortController();
    job.current = controller;
    setProgress('Preparing a copy on this device…');
    setError('');
    try {
      const next = await prepareCorrection(rule, file, plan, controller.signal, message => {
        if (!controller.signal.aborted) setProgress(message);
      });
      if (controller.signal.aborted) return;
      if (next.passed) setCandidate(next);
      else setError(`The copy (${formatBytes(next.copy.size)}) did not pass the required file checks. ${advice(next.copy.size)}`);
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof CorrectionLimitError
        ? e.message : 'Could not prepare a checked copy. ' + advice(file.size));
    } finally {
      if (job.current === controller) {
        job.current = undefined;
        setProgress('');
      }
    }
  }

  return (
    <section aria-label={`Fix ${rule.label}`} className="space-y-2 rounded-lg border border-line bg-subtle p-3 text-sm">
      <p className="font-semibold">Required for this upload — {spec || plan.format}</p>
      <p>{pdf ? 'Try reducing the PDF size without rebuilding scanned pages.'
        : `Try a ${plan.format} copy without cropping or changing dimensions.`} Your selected file stays in place until you choose the copy.</p>
      <p role="status" aria-atomic="true">{progress || (candidate &&
        `Required file checks passed. Original ${formatBytes(file.size)} · Copy ${formatBytes(candidate.copy.size)}. Check appearance before using it.`)}</p>
      {error && <p role="alert" className="text-danger">{error} Your selected file is unchanged.</p>}
      {candidate && url && (pdf
        ? <a className="inline-flex min-h-[44px] items-center text-primary underline" href={url} target="_blank" rel="noopener noreferrer">Review PDF in a new tab</a>
        : <img src={url} alt={`Corrected ${rule.label}`} className="max-h-64 max-w-full rounded object-contain" />)}
      <div className="flex flex-wrap gap-2">
        <button type="button" ref={action} className="btn-primary" disabled={!!candidate && !url}
          onClick={() => {
            if (progress) discard();
            else if (candidate) onApply(candidate.copy, candidate.checked);
            else void prepare();
          }}>
          {progress ? 'Cancel' : candidate ? 'Use corrected copy' : pdf ? 'Try compressing PDF' : 'Fix image'}
        </button>
        {candidate && <button type="button" className="btn-secondary" onClick={discard}>Keep original</button>}
      </div>
    </section>
  );
}
