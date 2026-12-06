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
  checks: {checkKey: string; outcome: CheckOutcome}[];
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

function rangeFor(check: DocumentCheck): Range | null {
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
  for (const { condition } of rules) {
    if (condition) {
      if (!choices.has(condition.questionKey)) choices.set(condition.questionKey, new Set());
      choices.get(condition.questionKey)!.add(condition.value);
    }
  }
  for (const rule of rules) {
    const { documentKey } = rule;
    const applicability = applicabilityFor(rule, answers, rule.condition ? choices.get(rule.condition.questionKey) : undefined);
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
    const mandatory = checks.filter((_, index) => rule.checks[index].enforcement === 'MANDATORY');
    const preferred = checks.filter((_, index) => rule.checks[index].enforcement === 'PREFERRED');
    const satisfied = (check: { outcome: CheckOutcome }) => check.outcome === 'PASS' || check.outcome === 'CONFIRMED';
    const mandatoryReady = (applicability === 'REQUIRED' || applicability === 'OPTIONAL')
      && rule.fulfillment !== 'OFFICIAL_PORTAL' && validation?.integrity === 'PASS' && mandatory.every(satisfied);
    let status: RuleStatus;
    if (applicability === 'NOT_APPLICABLE') status = 'NOT_APPLICABLE';
    else if (applicability === 'UNANSWERED' || rule.fulfillment === 'OFFICIAL_PORTAL') status = 'CHECK_OFFICIAL_INSTRUCTIONS';
    else if (rule.checks.some(c => c.kind === 'UNRESOLVED' && c.enforcement === 'MANDATORY')) status = 'CHECK_OFFICIAL_INSTRUCTIONS';
    else if (!file || validation?.integrity === 'NEEDS_CHANGES') status = 'NEEDS_CHANGES';
    else if (validation?.integrity !== 'PASS' || mandatory.some(c => c.outcome === 'CHECK_OFFICIAL_INSTRUCTIONS'))
      status = 'CHECK_OFFICIAL_INSTRUCTIONS';
    else if (mandatory.some(c => c.outcome === 'NEEDS_CHANGES')) status = 'NEEDS_CHANGES';
    else if (mandatory.some(c => c.outcome === 'AWAITING_CONFIRMATION')) status = 'AWAITING_CONFIRMATION';
    else if (preferred.some(c => c.outcome === 'CHECK_OFFICIAL_INSTRUCTIONS')) status = 'CHECK_OFFICIAL_INSTRUCTIONS';
    else if (preferred.some(c => c.outcome === 'NEEDS_CHANGES')) status = 'NEEDS_CHANGES';
    else if (preferred.some(c => c.outcome === 'AWAITING_CONFIRMATION')) status = 'AWAITING_CONFIRMATION';
    else if (checks.some(c => c.outcome === 'CONFIRMED')) status = 'CONFIRMED';
    else status = 'PASS';
    rows.push({ documentKey, applicability, status, mandatoryReady, checks });
    if (applicability === 'UNANSWERED' || (applicability === 'REQUIRED' && !mandatoryReady)) blocker = true;
    const optionalChecksPassed = applicability !== 'OPTIONAL' || checks.every(satisfied);
    if (mandatoryReady && optionalChecksPassed && file && validation?.mime && EXT.has(validation.mime)) {
      eligibleFiles.push({ documentKey, file, mime: validation.mime });
    }
  }
  return { ready: !blocker && eligibleFiles.length > 0, rows, eligibleFiles };
}

export async function buildReadyZip(readiness: Readiness): Promise<Blob> {
  if (!readiness.ready || readiness.eligibleFiles.length === 0) throw new Error('Checklist files are not ready.');
  const total = readiness.eligibleFiles.reduce((n, { file }) => n + file.size, 0);
  if (total > MAX_ZIP_BYTES) throw new Error('Files are too large for one ZIP. Download files individually.');
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const names = new Set<string>();
  for (const { documentKey, file, mime } of readiness.eligibleFiles) {
    const ext = EXT.get(mime);
    // Use only the verified rule key + detected format. Never use an uploaded
    // filename or allow paths/reserved root names in an archive.
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(documentKey) || documentKey.length > 80 ||
      !ext || file.size === 0 || file.size > MAX_FILE_BYTES) throw new Error('Unsafe ZIP entry.');
    const name = 'document-' + documentKey + '.' + ext;
    if (names.has(name)) throw new Error('Duplicate ZIP entry.');
    names.add(name);
    zip.file(name, await file.arrayBuffer());
  }
  return zip.generateAsync({ type: 'blob', compression: 'STORE' });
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
