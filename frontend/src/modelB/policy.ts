import { checkPinnedStatus, unknownStatus, type Answer, type DocumentCheck, type DocumentRule, type Pin, type PinnedStatus } from './api';
import { downloadBlob } from '../processing/image';
import { detectFormat, validateBlob } from '../validation/validate';

export type CheckOutcome = 'PASS' | 'NEEDS_CHANGES' | 'CHECK_OFFICIAL_INSTRUCTIONS' | 'CONFIRMED' | 'AWAITING_CONFIRMATION';
export type RuleStatus = CheckOutcome | 'NOT_APPLICABLE';
export type Applicability = 'REQUIRED' | 'OPTIONAL' | 'NOT_APPLICABLE' | 'UNANSWERED';
export interface MachineResults {
  file: Blob;
  rule: DocumentRule;
  mime: string | null;
  integrity: 'PASS' | 'NEEDS_CHANGES' | 'CHECK_OFFICIAL_INSTRUCTIONS';
  checks: Record<string, CheckOutcome>;
}
export interface RuleResult {
  documentKey: string;
  applicability: Applicability;
  status: RuleStatus;
  mandatoryReady: boolean;
  /**
   * True when the official notice does not specify this upload's format
   * and/or file size, so technical compliance cannot be verified here.
   * Such a file can still be ready (readable + explicit confirmation that
   * the applicant checked the official instructions — owner policy
   * 2026-12-10), but it must never be described as technically validated.
   */
  technicalUnverified: boolean;
  /**
   * True when a preferred check failed or could not be checked. Preferred
   * guidance never blocks readiness or ZIP eligibility; this flag lets the
   * UI show "Ready" with a warning instead of a misleading failure.
   */
  preferredWarning: boolean;
  /** True when the preferred warning is an outstanding applicant
   *  confirmation, so the card can say so specifically. */
  preferredConfirmationOutstanding: boolean;
  checks: {checkKey: string; outcome: CheckOutcome}[];
}

/**
 * Which technical aspects of an upload the official notice leaves
 * unspecified: 'format' and/or 'file size'. An aspect is unspecified when
 * there is no MACHINE check for it (absent from the definition, or present
 * only as UNRESOLVED because the notice prints no verifiable value).
 * Portal steps are not uploads and always return [].
 */
export function technicalUnverifiedAspects(rule: DocumentRule): string[] {
  if (rule.fulfillment === 'OFFICIAL_PORTAL') return [];
  const aspects: string[] = [];
  if (!rule.checks.some(c => c.field === 'FORMAT' && c.kind === 'MACHINE')) aspects.push('format');
  if (!rule.checks.some(c => c.field === 'FILE_BYTES' && c.kind === 'MACHINE')) aspects.push('file size');
  return aspects;
}
export interface EligibleFile { documentKey: string; file: Blob; mime: string }
export interface Readiness { ready: boolean; rows: RuleResult[]; eligibleFiles: EligibleFile[] }

const MIME = new Map([['JPEG', 'image/jpeg'], ['PNG', 'image/png'], ['PDF', 'application/pdf']]);
const EXT = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['application/pdf', 'pdf']]);
export const OTHER_CONDITION_ANSWER = '__not-listed__';
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const MAX_ZIP_BYTES = 64 * 1024 * 1024;

export function confirmationKey(documentKey: string, checkKey: string): string {
  return documentKey + ':' + checkKey;
}

export function applicabilityFor(rule: DocumentRule, answers: Readonly<Record<string, Answer>>,
  reviewed?: ReadonlySet<Answer>): Applicability {
  if (rule.requiredness !== 'CONDITIONAL') return rule.requiredness;
  const condition = rule.condition;
  if (!condition || condition.operator !== 'EQ' || !Object.prototype.hasOwnProperty.call(answers, condition.questionKey)) return 'UNANSWERED';
  const answer = answers[condition.questionKey];
  if (typeof answer !== typeof condition.value) return 'UNANSWERED';
  if (typeof answer === 'string' && answer !== condition.value && answer !== OTHER_CONDITION_ANSWER
    && !reviewed?.has(answer)) return 'UNANSWERED';
  return answer === condition.value ? 'REQUIRED' : 'NOT_APPLICABLE';
}

type NumericField = 'FILE_BYTES' | 'WIDTH_PX' | 'HEIGHT_PX' | 'DPI' | 'PDF_PAGE_COUNT';
type Range = { low: bigint; high: bigint };
const SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const FILE_UNIT: ReadonlyMap<string, bigint> = new Map([
  ['B', 1n], ['kB', 1000n], ['MB', 1000000n], ['KiB', 1024n], ['MiB', 1048576n],
]);

function numericField(field: string): field is NumericField {
  return field === 'FILE_BYTES' || field === 'WIDTH_PX' || field === 'HEIGHT_PX'
    || field === 'DPI' || field === 'PDF_PAGE_COUNT';
}

function numericRange(raw: unknown, field: NumericField): Range | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  if (Object.keys(value).some(key => !['unit', 'min', 'max', 'minInclusive', 'maxInclusive'].includes(key))) return null;
  const expected = field === 'PDF_PAGE_COUNT' ? 'pages' : field === 'DPI' ? 'dpi' : 'px';
  const factor = field === 'FILE_BYTES' && typeof value.unit === 'string' ? FILE_UNIT.get(value.unit)
    : field !== 'FILE_BYTES' && value.unit === expected ? 1n : undefined;
  if (!factor) return null;

  function endpoint(raw: unknown, inclusive: unknown, lower: boolean): bigint | null {
    if (raw == null) return inclusive === undefined ? (lower ? 1n : SAFE) : null;
    if (typeof inclusive !== 'boolean') return null;
    const representation = typeof raw === 'number' && Number.isSafeInteger(raw) ? String(raw) : raw;
    if (typeof representation !== 'string') return null;
    const decimal = /^(\d{1,16})(?:\.(\d{1,9}))?$/.exec(representation);
    if (!decimal || decimal[0] !== representation) return null;
    const fraction = decimal[2] ?? '';
    const denominator = 10n ** BigInt(fraction.length);
    const amount = BigInt(decimal[1] + fraction);
    if (amount <= 0n || amount > SAFE * denominator
      || (field !== 'FILE_BYTES' && amount % denominator !== 0n)) return null;
    const numerator = amount * factor!;
    if (numerator > SAFE * denominator) return null;
    const floor = numerator / denominator;
    const ceil = floor + (numerator % denominator === 0n ? 0n : 1n);
    // Integer measurements compared to the exact decimal threshold, not a rounded display value.
    return lower ? (inclusive ? ceil : floor + 1n) : (inclusive ? floor : ceil - 1n);
  }

  if (value.min == null && value.max == null) return null;
  const low = endpoint(value.min, value.minInclusive, true), high = endpoint(value.max, value.maxInclusive, false);
  return low !== null && high !== null && low <= high && low > 0n && high <= SAFE ? { low, high } : null;
}

export function rangeFor(check: DocumentCheck): Range | null {
  return check.kind === 'MACHINE' && numericField(check.field) && check.sourceValueText?.trim()
    ? numericRange(check.value, check.field) : null;
}

function disjoint(a: Range, b: Range): boolean {
  return a.low > b.high || b.low > a.high;
}

export function checkBound(raw: unknown, measured: number | null, field: NumericField = 'FILE_BYTES'): CheckOutcome {
  if (field === 'DPI' || measured == null || !Number.isSafeInteger(measured) || measured <= 0) {
    return 'CHECK_OFFICIAL_INSTRUCTIONS';
  }
  const range = numericRange(raw, field);
  if (!range) return 'CHECK_OFFICIAL_INSTRUCTIONS';
  const actual = BigInt(measured);
  return actual < range.low || actual > range.high ? 'NEEDS_CHANGES' : 'PASS';
}

function checkMachine(check: DocumentCheck, file: Blob, mime: string | null, width: number | null,
  height: number | null, pages: number | null): CheckOutcome {
  switch (check.field) {
    case 'FORMAT':
      if (!Array.isArray(check.value) || check.value.length === 0 || !check.value.every(v => typeof v === 'string')) {
        return 'CHECK_OFFICIAL_INSTRUCTIONS';
      }
      return mime ? (check.value.includes(mime) ? 'PASS' : 'NEEDS_CHANGES') : 'CHECK_OFFICIAL_INSTRUCTIONS';
    case 'FILE_BYTES':
    case 'WIDTH_PX':
    case 'HEIGHT_PX':
    case 'PDF_PAGE_COUNT':
      if (!check.sourceValueText?.trim()) return 'CHECK_OFFICIAL_INSTRUCTIONS';
      return checkBound(check.value, check.field === 'FILE_BYTES' ? file.size
        : check.field === 'WIDTH_PX' ? width : check.field === 'HEIGHT_PX' ? height : pages, check.field);
    // Displayed image dimensions do not prove physical DPI.
    default: return 'CHECK_OFFICIAL_INSTRUCTIONS';
  }
}

export async function validateDocument(rule: DocumentRule, file: Blob): Promise<MachineResults> {
  const checks = Object.create(null) as Record<string, CheckOutcome>;
  const outcome: MachineResults = { file, rule, mime: null, integrity: 'CHECK_OFFICIAL_INSTRUCTIONS', checks };
  if (rule.fulfillment === 'OFFICIAL_PORTAL') return outcome;
  if (file.size === 0) {
    outcome.integrity = 'NEEDS_CHANGES';
    return outcome;
  }
  // A browser inspection limit is not evidence that an official size limit was exceeded.
  if (file.size > MAX_FILE_BYTES) return outcome;
  try {
    let width: number | null = null, height: number | null = null, pages: number | null = null;
    const format = detectFormat(new Uint8Array(await file.slice(0, 8).arrayBuffer()));
    if ((format === 'JPEG' || format === 'PNG') && typeof createImageBitmap !== 'function') return outcome;
    if (format === 'PDF') {
      outcome.mime = 'application/pdf';
      if (file.type && file.type !== outcome.mime) {
        outcome.integrity = 'NEEDS_CHANGES';
        return outcome;
      }
      try {
        const { PDFDocument } = await import('pdf-lib');
        const pdf = await PDFDocument.load(await file.arrayBuffer(), {
          ignoreEncryption: false, throwOnInvalidObject: true,
        });
        pages = pdf.getPageCount();
      } catch {
        outcome.integrity = 'NEEDS_CHANGES';
        return outcome;
      }
      if (!Number.isSafeInteger(pages) || pages <= 0) {
        outcome.integrity = 'NEEDS_CHANGES';
        return outcome;
      }
    } else {
      const report = await validateBlob(file, null);
      outcome.mime = report.detectedFormat ? MIME.get(report.detectedFormat) ?? null : null;
      if (report.overall !== 'PASS' || !outcome.mime || outcome.mime === 'application/pdf') {
        outcome.integrity = 'NEEDS_CHANGES';
        return outcome;
      }
      width = report.widthPx;
      height = report.heightPx;
    }
    outcome.integrity = 'PASS';
    const ranges = new Map(rule.checks.map(check => [check, rangeFor(check)]));
    for (const check of rule.checks) {
      if (check.kind !== 'MACHINE') continue;
      const range = ranges.get(check);
      const conflict = range && rule.checks.some(other => {
        const candidate = ranges.get(other);
        return other !== check && other.field === check.field && candidate
          && (check.enforcement === 'PREFERRED' || other.enforcement === 'MANDATORY')
          && disjoint(range, candidate);
      });
      checks[check.checkKey] = conflict ? 'CHECK_OFFICIAL_INSTRUCTIONS'
        : checkMachine(check, file, outcome.mime, width, height, pages);
    }
  } catch {
    // A failed read/decoder never creates a passing artifact.
    outcome.integrity = 'CHECK_OFFICIAL_INSTRUCTIONS';
  }
  return outcome;
}

export function evaluateChecklist(
  rules: readonly DocumentRule[],
  answers: Readonly<Record<string, Answer>>,
  files: Readonly<Record<string, Blob>>,
  validations: Readonly<Record<string, MachineResults>>,
  confirmations: Readonly<Record<string, boolean>>,
): Readiness {
  const rows: RuleResult[] = [];
  const eligibleFiles: EligibleFile[] = [];
  let blocker = !rules.length;
  const choices = new Map<string, Set<Answer>>();
  const replaced = new Set<string>();
  for (const rule of rules) {
    const { condition } = rule;
    if (condition) {
      if (!choices.has(condition.questionKey)) choices.set(condition.questionKey, new Set());
      choices.get(condition.questionKey)!.add(condition.value);
      // Selection changes which document applies. Its own file checks
      // and confirmation still have to pass before it counts as ready.
      if (rule.replaces && rule.requiredness === 'CONDITIONAL' && applicabilityFor(rule, answers) === 'REQUIRED') {
        replaced.add(rule.replaces);
      }
    }
  }
  for (const rule of rules) {
    const { documentKey } = rule;
    const applicability = replaced.has(documentKey) ? 'NOT_APPLICABLE'
      : applicabilityFor(rule, answers, rule.condition ? choices.get(rule.condition.questionKey) : undefined);
    const file = files[documentKey];
    const previous = validations[documentKey];
    const validation = previous?.file === file && previous?.rule === rule ? previous : undefined;
    const checks = rule.checks.map(check => {
      let outcome: CheckOutcome = 'CHECK_OFFICIAL_INSTRUCTIONS';
      if (applicability !== 'NOT_APPLICABLE' && applicability !== 'UNANSWERED') {
        if (check.kind === 'MACHINE') outcome = validation?.checks[check.checkKey] ?? 'CHECK_OFFICIAL_INSTRUCTIONS';
        if (check.kind === 'APPLICANT_CONFIRMATION') {
          outcome = validation?.integrity === 'PASS' && confirmations[confirmationKey(documentKey, check.checkKey)] === true
            ? 'CONFIRMED' : 'AWAITING_CONFIRMATION';
        }
      }
      return { checkKey: check.checkKey, outcome };
    });
    const mandatory = checks.filter((_, index) => rule.checks[index].enforcement === 'MANDATORY'
      && rule.checks[index].kind !== 'UNRESOLVED');
    const preferred = checks.filter((_, index) => rule.checks[index].enforcement === 'PREFERRED');
    const satisfied = (check: { outcome: CheckOutcome }) => check.outcome === 'PASS' || check.outcome === 'CONFIRMED';
    const technicalUnverified = technicalUnverifiedAspects(rule).length > 0;
    // Owner policy 2026-12-10 (Prompt 2 D-1): an upload whose format/size
    // the notice does not specify is not permanently blocked. It is ready
    // when the file is readable, every genuinely specified mandatory check
    // passes, and the applicant explicitly confirms they checked the
    // official instructions. UNRESOLVED checks therefore never block, but
    // an unverified rule without a satisfied confirmation is not ready.
    const hasConfirmation = rule.checks.some(c => c.kind === 'APPLICANT_CONFIRMATION');
    const confirmationSatisfied = checks.some((check, index) =>
      rule.checks[index].kind === 'APPLICANT_CONFIRMATION' && check.outcome === 'CONFIRMED');
    // Every technically unverified rule in the 19 researched profiles
    // carries a mandatory confirmation check (regression-tested); the
    // hasConfirmation guard keeps synthetic rules without one usable.
    const mandatoryReady = (applicability === 'REQUIRED' || applicability === 'OPTIONAL')
      && rule.fulfillment !== 'OFFICIAL_PORTAL' && validation?.integrity === 'PASS'
      && mandatory.every(satisfied)
      && (!technicalUnverified || !hasConfirmation || confirmationSatisfied);
    let status: RuleStatus;
    if (applicability === 'NOT_APPLICABLE') status = 'NOT_APPLICABLE';
    else if (applicability === 'UNANSWERED' || rule.fulfillment === 'OFFICIAL_PORTAL') status = 'CHECK_OFFICIAL_INSTRUCTIONS';
    else if (!file || validation?.integrity === 'NEEDS_CHANGES') status = 'NEEDS_CHANGES';
    else if (validation?.integrity !== 'PASS' || mandatory.some(c => c.outcome === 'CHECK_OFFICIAL_INSTRUCTIONS'))
      status = 'CHECK_OFFICIAL_INSTRUCTIONS';
    else if (mandatory.some(c => c.outcome === 'NEEDS_CHANGES')) status = 'NEEDS_CHANGES';
    else if (mandatory.some(c => c.outcome === 'AWAITING_CONFIRMATION')
      || (technicalUnverified && hasConfirmation && !confirmationSatisfied)) status = 'AWAITING_CONFIRMATION';
    else if (preferred.some(c => c.outcome === 'CHECK_OFFICIAL_INSTRUCTIONS')) status = 'CHECK_OFFICIAL_INSTRUCTIONS';
    else if (preferred.some(c => c.outcome === 'NEEDS_CHANGES')) status = 'NEEDS_CHANGES';
    else if (preferred.some(c => c.outcome === 'AWAITING_CONFIRMATION')) status = 'AWAITING_CONFIRMATION';
    else if (checks.some(c => c.outcome === 'CONFIRMED')) status = 'CONFIRMED';
    else status = 'PASS';
    const preferredWarning = preferred.some(c => c.outcome === 'NEEDS_CHANGES' || c.outcome === 'CHECK_OFFICIAL_INSTRUCTIONS' || c.outcome === 'AWAITING_CONFIRMATION');
    const preferredConfirmationOutstanding = preferred.some(c => c.outcome === 'AWAITING_CONFIRMATION');
    rows.push({ documentKey, applicability, status, mandatoryReady, technicalUnverified, preferredWarning, preferredConfirmationOutstanding, checks });
    if (applicability === 'UNANSWERED' || (applicability === 'REQUIRED' && !mandatoryReady)) blocker = true;
    // Preferred guidance never blocks ZIP eligibility, including for
    // optional documents; only mandatory checks gate it.
    const optionalChecksPassed = applicability !== 'OPTIONAL'
      || checks.every((check, index) => rule.checks[index].kind === 'UNRESOLVED'
        || rule.checks[index].enforcement !== 'MANDATORY' || satisfied(check));
    if (mandatoryReady && optionalChecksPassed && file && validation?.mime && EXT.has(validation.mime)) {
      eligibleFiles.push({ documentKey, file, mime: validation.mime });
    }
  }
  return { ready: !blocker && eligibleFiles.length > 0, rows, eligibleFiles };
}

const SAFE_KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The extension for an eligible file, after the entry-safety checks every
 * ZIP entry must pass: a verified rule key, a whitelisted detected format,
 * a non-empty file under the per-file cap. Throws on anything unsafe.
 */
function checkedExtension({ documentKey, file, mime }: EligibleFile): string {
  const ext = EXT.get(mime);
  // Use only the verified rule key + detected format. Never use an uploaded
  // filename or allow paths/reserved root names in an archive.
  if (!SAFE_KEY.test(documentKey) || documentKey.length > 80 ||
    !ext || file.size === 0 || file.size > MAX_FILE_BYTES) throw new Error('Unsafe ZIP entry.');
  return ext;
}

async function assembleZip(entries: readonly { name: string; file: Blob }[]): Promise<Blob> {
  const total = entries.reduce((n, { file }) => n + file.size, 0);
  if (total > MAX_ZIP_BYTES) throw new Error('Files are too large for one ZIP. Download files individually.');
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const names = new Set<string>();
  for (const { name, file } of entries) {
    if (names.has(name)) throw new Error('Duplicate ZIP entry.');
    names.add(name);
    zip.file(name, await file.arrayBuffer());
  }
  return zip.generateAsync({ type: 'blob', compression: 'STORE' });
}

export async function buildReadyZip(readiness: Readiness): Promise<Blob> {
  if (!readiness.ready || readiness.eligibleFiles.length === 0) throw new Error('Checklist files are not ready.');
  return assembleZip(readiness.eligibleFiles.map((entry) => ({
    name: 'document-' + entry.documentKey + '.' + checkedExtension(entry),
    file: entry.file,
  })));
}

/**
 * The public download name for one prepared file (owner, 2026-12-08 —
 * meaningful file names): "{exam-slug}-{document-key}.{ext}", e.g.
 * "jee-main-photo.jpg". Returns null when the slug, key or detected
 * format is not safe to put in a file name.
 */
/**
 * MIME type for naming an individual download, derived from the file's
 * actual bytes (or an already-validated detected MIME) — never from the
 * original filename or the browser-supplied type, both of which can
 * mislabel the content (JPEG bytes named scan.pdf). Unknown formats
 * return null so no extension is invented.
 */
export async function downloadMimeFor(file: Blob, knownMime?: string | null): Promise<string | null> {
  if (knownMime && EXT.has(knownMime)) return knownMime;
  try {
    const format = detectFormat(new Uint8Array(await file.slice(0, 8).arrayBuffer()));
    return MIME.get(format) ?? null;
  } catch {
    return null;
  }
}

export function publicFileName(examSlug: string, documentKey: string, mime: string): string | null {
  const ext = EXT.get(mime);
  if (!SAFE_KEY.test(examSlug) || examSlug.length > 80 || !SAFE_KEY.test(documentKey)
    || documentKey.length > 80 || !ext) return null;
  return `${examSlug}-${documentKey}.${ext}`;
}

/**
 * A ZIP from an explicit eligible-file list (owner, 2026-12-08 — partial
 * downloads): whatever is Ready goes in, even when other required
 * documents are still missing. This does NOT weaken buildReadyZip's
 * strict all-ready contract, which the legacy dashboard relies on; the
 * same entry-safety checks apply, and entries carry the public
 * "{exam-slug}-{document-key}.{ext}" names.
 */
export async function buildEligibleZip(files: readonly EligibleFile[], examSlug: string): Promise<Blob> {
  if (files.length === 0) throw new Error('No ready files to download yet.');
  if (!SAFE_KEY.test(examSlug) || examSlug.length > 80) throw new Error('Unsafe ZIP entry.');
  return assembleZip(files.map((entry) => {
    checkedExtension(entry);
    const name = publicFileName(examSlug, entry.documentKey, entry.mime);
    if (!name) throw new Error('Unsafe ZIP entry.');
    return { name, file: entry.file };
  }));
}

export async function downloadReadyZip(pin: Pin, readiness: Readiness,
  handoff: (zip: Blob, name: string) => void = downloadBlob, stillCurrent: () => boolean = () => true): Promise<PinnedStatus> {
  const archive = await buildReadyZip(readiness);
  if (!stillCurrent()) return unknownStatus(pin);
  // This fresh check is deliberately after assembly, immediately before the
  // synchronous browser handoff. An earlier status never authorizes export.
  const status = await checkPinnedStatus(pin);
  if (!stillCurrent()) return unknownStatus(pin);
  if (status.status === 'ACTIVE_UNCHANGED') handoff(archive, 'exam-documents.zip');
  return status;
}
