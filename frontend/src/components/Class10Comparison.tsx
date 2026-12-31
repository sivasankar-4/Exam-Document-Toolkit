import { useEffect, useState } from 'react';
import type { DocumentRule } from '../modelB/api';
import { parsePrintedKbBounds, sizeBoundaryWarning, sourcesForRule } from '../modelB/draftProfile';
import { rangeFor, type MachineResults } from '../modelB/policy';
import type { ExamProfileEntry } from '../modelB/profiles';

// Only these notice editions have been paired. Never infer equivalence from a
// document label, a shared MIME type, or an unrelated exam's numeric limits.
const notices = [
  ['jee-main', '2027', 'session-1', 'class10-evidence'],
  ['ibps-po', 'crp-po-mt-xvi', '2026', 'class10-certificate'],
  ['ibps-clerk', 'crp-csa-xvi', '2026', 'class10-certificate'],
  ['ibps-rrb-po', 'crp-rrb-xv', '2026', 'class10-certificate'],
  ['ibps-rrb-clerk', 'crp-rrbs-xv', '2026', 'class10-certificate'],
] as const;

function limitFor(entries: readonly ExamProfileEntry[], [slug, cycle, session, key]: typeof notices[number]) {
  const entry = entries.find(e => e.slug === slug);
  if (!entry) return null;
  const { scope, rules } = entry.profile;
  const rule = rules.find(r => r.documentKey === key);
  if (scope.examSlug !== slug || scope.cycleKey !== cycle || scope.sessionKey !== session ||
      scope.stageKey !== 'online-application' || !rule || rule.condition || rule.requiredness !== 'REQUIRED' ||
      rule.fulfillment !== 'EXTERNAL_FILE') return null;
  const checks = rule.checks.filter(c => c.enforcement === 'MANDATORY' && c.kind !== 'APPLICANT_CONFIRMATION');
  const format = checks.find(c => c.field === 'FORMAT');
  const size = checks.find(c => c.field === 'FILE_BYTES');
  if (checks.length !== 2 || format?.kind !== 'MACHINE' || format.sourceValueText !== 'PDF' ||
      !Array.isArray(format.value) || format.value.length !== 1 || format.value[0] !== 'application/pdf' || !size) return null;
  const source = sourcesForRule(entry.profile, rule).find(s =>
    format.evidenceKeys.includes(s.key) && size.evidenceKeys.includes(s.key) && s.url.startsWith('https://'));
  const printed = parsePrintedKbBounds(size.sourceValueText);
  const range = rangeFor(size);
  if (!source || !printed?.maxInclusive || !range || Number(range.high) !== printed.max * 1000 ||
      Number(range.low) !== (printed.min === null ? 1 : printed.min * 1000)) return null;
  return { rule, source, name: entry.examName, ...printed };
}

type Limit = NonNullable<ReturnType<typeof limitFor>>;

export function comparisonLimits(entries: readonly ExamProfileEntry[]) {
  const [jee, ...banks] = notices.map(notice => limitFor(entries, notice));
  const ibps = banks[0];
  // Only group notices while all four really share one maximum and no minimum.
  if (!jee || jee.min === null || !ibps || banks.some(bank => !bank || bank.min !== null || bank.max !== ibps.max)) return null;
  return { jee, ibps, banks: banks.filter((bank): bank is Limit => !!bank) };
}

function bytes(n: number) {
  return n.toLocaleString('en-US') + (n === 1 ? ' byte' : ' bytes');
}

function Result({ label, limit, size }: { label: string; limit: Limit; size: number }) {
  const { min, max, rule } = limit;
  const below = (min ?? 0) * 1000 - size, over = size - max * 1000;
  const borderline = sizeBoundaryWarning(rule, size);
  return (
    <div>
      <p className="font-semibold">{label} · <span className="whitespace-nowrap">{min === null ? 'Up to ' : min + '–'}{max} KB</span></p>
      <p>{below > 0 ? bytes(below) + ' below minimum' : over > 0 ? bytes(over) + ' over maximum' : 'Within size limits here'}</p>
      {borderline && <p className="text-warning-text">Close to the limit. At 1,024 bytes per KB this would be {over > 0 ? 'within range' : 'too small'}.</p>}
    </div>
  );
}

// The checklist already loaded this registry. Keep its lazy import boundary
// and retain only public rules, never another copy of the student's file.
function CompareLimits({ rule, size }: { rule: DocumentRule; size: number }) {
  const [limits, setLimits] = useState<ReturnType<typeof comparisonLimits>>(null);
  useEffect(() => {
    let active = true;
    import('../modelB/profiles').then(({ EXAM_PROFILE_ENTRIES }) => {
      if (active) setLimits(comparisonLimits(EXAM_PROFILE_ENTRIES));
    }).catch(() => { /* The optional comparison must never block the checklist. */ });
    return () => { active = false; };
  }, []);
  if (!limits || ![limits.jee, ...limits.banks].some(item => item.rule === rule)) return null;
  const { jee, ibps, banks } = limits;
  return (
    <details className="rounded-lg bg-subtle px-3 text-sm">
      <summary className="min-h-[44px] cursor-pointer py-3 font-semibold text-primary">Compare Class 10 PDF limits</summary>
      <div className="space-y-3 break-words pb-3">
        <p>PDF · {bytes(size)}<br />Type and size only. 1 KB = 1,000 bytes here.</p>
        <div>
          <Result label={jee.name + ' · Session 1'} limit={jee} size={size} />
          <p>One legible certificate <strong>or marksheet</strong> (Class 10 or equivalent).</p>
        </div>
        <div>
          <Result label="4 IBPS exams (2026)" limit={ibps} size={size} />
          <p>Clear A4 <strong>certificate</strong> (SSC, SSLC, Class 10 or equivalent). A marksheet alone is insufficient. No minimum stated.</p>
        </div>
        <p>Check the document, page size and legibility yourself.</p>
        <div>
          <p className="font-semibold">Official notices</p>
          {[jee, ...banks].map(item => (
            <a className="flex min-h-[44px] items-center text-primary underline" key={item.name}
              href={item.source.url} target="_blank" rel="noopener noreferrer">
              {item.name}<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ))}
        </div>
      </div>
    </details>
  );
}

export default function Class10Comparison({ rule, file, validation }: {
  rule: DocumentRule; file: File; validation?: MachineResults;
}) {
  if (!notices.some(([, , , key]) => key === rule.documentKey) ||
      validation?.file !== file || validation.rule !== rule ||
      validation.integrity !== 'PASS' || validation.mime !== 'application/pdf') return null;
  return <CompareLimits rule={rule} size={file.size} />;
}
