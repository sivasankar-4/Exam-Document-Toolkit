import type { ExamProfileEntry } from '../modelB/profiles';
import { printedFormat, sizeBoundaryWarning, sourcesForRule } from '../modelB/draftProfile';
import { checkBound, rangeFor } from '../modelB/policy';
import type { ValidationReport } from '../validation/validate';

// Pin the reviewed application cycles. Never promote another year's rule by slug alone.
export function signatureGuide(entry: ExamProfileEntry) {
  const { profile, toolPreset } = entry;
  const { examSlug, cycleKey, sessionKey, stageKey } = profile.scope;
  const jee = examSlug === 'jee-main' && cycleKey === '2027' && sessionKey === 'session-1';
  const ibps = examSlug === 'ibps-po' && cycleKey === 'crp-po-mt-xvi' && sessionKey === '2026';
  if ((!jee && !ibps) || stageKey !== 'online-application') return null;
  const rule = profile.rules.find(r => r.documentKey === 'signature' && r.preparationMethod === 'SIGNATURE');
  if (!rule) return null;
  const size = rule.checks.find(c => c.field === 'FILE_BYTES');
  const bounds = size && rangeFor(size);
  const format = rule.checks.find(c => c.field === 'FORMAT');
  const label = printedFormat(rule);
  const sources = sourcesForRule(profile, rule);
  const keys = new Set(rule.checks.flatMap(c => c.evidenceKeys));
  if (!size || !bounds || !label || !rule.checks.some(c => c.kind === 'APPLICANT_CONFIRMATION')
    || format?.kind !== 'MACHINE' || !Array.isArray(format.value)
    || format.value.length !== 1 || format.value[0] !== 'image/jpeg'
    || !keys.has('signature-source') || sources.length !== keys.size
    || sources.some(s => !s.url.startsWith(ibps ? 'https://www.ibps.in/' : 'https://cdnbbsr.s3waas.gov.in/')
      || !s.locator)) return null;
  const width = rule.checks.find(c => c.field === 'WIDTH_PX');
  const height = rule.checks.find(c => c.field === 'HEIGHT_PX');
  const w = width && rangeFor(width);
  const h = height && rangeFor(height);
  if (jee && (width || height)) return null;
  if (ibps && (!w || !h || w.low !== w.high || h.low !== h.high
    || width?.enforcement !== 'PREFERRED' || height?.enforcement !== 'PREFERRED')) return null;
  return {
    id: toolPreset, name: jee ? entry.examName + ' · Session 1' : entry.examName + ' · 2026',
    rule, size, format: label, sources, ibps,
    min: Number(bounds.low), max: Number(bounds.high),
    pixels: w && h ? { width: Number(w.low), height: Number(h.low) } : null,
  };
}

export type SignatureGuide = NonNullable<ReturnType<typeof signatureGuide>>;
const limits = (g: SignatureGuide) => `${g.min / 1000}–${g.max / 1000} KB`;
const pixels = (g: SignatureGuide) => g.pixels
  ? `${g.pixels.width} × ${g.pixels.height} px preferred` : 'No pixel dimensions stated';

export function SignatureRequirements({ guide, custom }: { guide: SignatureGuide; custom: boolean }) {
  return (
    <div className="mt-2 text-sm">
      <p className="font-semibold">{guide.format} · {limits(guide)} · {pixels(guide)}</p>
      {custom && <p role="status" className="font-semibold text-warning-text">Custom settings. The notice limits above still apply.</p>}
      <details>
        <summary className="cursor-pointer py-3 text-primary">Applications closed · Sources checked 31 Dec 2026</summary>
        <p>Signature rules for this cycle only. Later changes are unverified.</p>
        {guide.sources.map(source => (
          <a key={source.key} className="flex min-h-[44px] items-center text-primary underline"
            href={source.url} target="_blank" rel="noopener noreferrer">
            {source.title} — {source.locator}<span className="sr-only"> (new tab)</span>
          </a>
        ))}
      </details>
    </div>
  );
}

export function compareSignature(guide: SignatureGuide, report: Pick<ValidationReport, 'sizeBytes' | 'detectedFormat'>) {
  const size = checkBound(guide.size.value, report.sizeBytes);
  const formatOK = report.detectedFormat === 'JPEG';
  return { size, formatOK, matches: formatOK && size === 'PASS' };
}

export function SignatureResult({ guide, report, url, originalPixels }: {
  guide: SignatureGuide; report: ValidationReport; url: string; originalPixels: number;
}) {
  const { widthPx: w, heightPx: h, sizeBytes } = report;
  const { size, formatOK } = compareSignature(guide, report);
  const borderline = sizeBoundaryWarning(guide.rule, sizeBytes);
  const sizeFix = sizeBytes < guide.min
    ? 'Below minimum. Try a clearer scan or more pixels if allowed.'
    : 'Reduce file size.';
  const reviewPixels = guide.pixels && w && h && (w !== guide.pixels.width || h !== guide.pixels.height);
  return (
    <section aria-label="Signature comparison" className="space-y-2 text-sm">
      <h3 className="font-semibold">{guide.name} · Signature</h3>
      <table className="w-full table-fixed text-left">
        <thead><tr><th scope="col">Notice</th><th scope="col">Prepared file</th></tr></thead>
        <tbody className="align-top">
          <tr><td>{guide.format}</td><td>{report.detectedFormat ?? 'Unknown'}{!formatOK && <strong className="block text-danger">Choose JPEG.</strong>}</td></tr>
          <tr><td>{limits(guide)}</td><td>{sizeBytes.toLocaleString('en-US')} bytes
            <span className="block">{size === 'PASS' ? 'Within local range' :
              size === 'NEEDS_CHANGES' ? <strong className="text-danger">{sizeFix}</strong> : 'Size unverified'}</span>
          </td></tr>
          <tr><td className="pr-2">{pixels(guide)}</td><td>
            {w && h ? `${w} × ${h} px` : 'Unknown'}
            {reviewPixels && <strong className="block text-warning-text">Review · differs from preferred size</strong>}
          </td></tr>
        </tbody>
      </table>
      <p>1 KB = 1,000 bytes here. Portal byte limits are unconfirmed.</p>
      {borderline && <p className="font-semibold text-warning-text">Near a boundary. At 1,024 bytes per KB the size result changes. Aim inside the range.</p>}
      <p><strong>Check yourself</strong> · {guide.rule.instructions} {guide.ibps && 'Check the scan settings (at least 200 dpi, True Colour).'} Check the portal preview. Acceptance is not guaranteed.</p>
      {w && h && <>
        {w * h > originalPixels && <p className="text-warning-text">Enlarged from the original. Check for blurred strokes.</p>}
        <details key={url}>
          <summary className="cursor-pointer py-3 text-primary">Inspect output · 1 image pixel per CSS pixel</summary>
          <div className="max-h-64 overflow-auto" tabIndex={0} role="region" aria-label="Scrollable encoded signature">
            <img src={url} alt="Prepared signature" className="max-w-none" style={{ width: w, height: h }} />
          </div>
        </details>
      </>}
    </section>
  );
}
