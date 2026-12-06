import draft from '../../../docs/jee-main-2027-session-1.draft.json';
import type { ActiveProfile, DocumentRule } from './api';

/**
 * JEE Main 2027 Session 1 requirement data for the public requirements page
 * and the Prepare & Download workspace.
 *
 * Source of the data: the reviewed evidence draft in
 * `docs/jee-main-2027-session-1.draft.json`, which records the research in
 * PROJECT_STATUS.md ("JEE Main 2027 Session 1 evidence pilot", 2026-12-05)
 * against the official NTA JEE Main 2027 Information Bulletin and FAQ.
 *
 * HONESTY LIMITS — read before changing this file:
 * - This is a researched DRAFT. No Model B profile for this scope has been
 *   imported, independently approved or activated, and this module does not
 *   bypass the Model B feature gate (`VITE_MODEL_B_PUBLIC_ENABLED`) or claim
 *   activation. The pages that use it label it as a draft researched from the
 *   official bulletin. When a real profile is activated through Model B,
 *   remove these static routes and let the gated journey serve this scope.
 * - File sizes (owner decision, 2026-12-06 — "Option B", approved by siva):
 *   the ranges printed in the official bulletin (e.g. "10–200 kB") ARE
 *   converted into numeric byte bounds in this module's mapping layer: each
 *   FILE_BYTES check becomes kind MACHINE with the printed endpoints,
 *   endpoints included, read literally with 1 kB = 1,000 bytes — matching
 *   the shared policy engine's unit table. What remains unresolved is only
 *   the byte definition itself: NTA does not say whether its portal counts
 *   1 kB as 1,000 or 1,024 bytes, nor does it confirm rounding
 *   (PROJECT_STATUS.md, "Official byte-boundary follow-up (2026-12-05):
 *   UNRESOLVED"). That single ambiguity is surfaced to applicants as a
 *   boundary warning (see `sizeBoundaryWarning`) for files in the narrow
 *   band where the two readings disagree. The research JSON is unchanged
 *   and remains the evidence record, UNRESOLVED checks and all; the
 *   conversion happens only here. If a printed range cannot be parsed, the
 *   check stays UNRESOLVED — fail-safe, never guessed.
 * - No pixel dimensions are recorded for the photo or signature because the
 *   bulletin research states none. Do not add dimensions from other sources.
 */

type DraftRule = (typeof draft.rules)[number];
type DraftCheck = DraftRule['checks'][number];

function preparationMethod(rule: DraftRule): DocumentRule['preparationMethod'] {
  if (rule.documentKey === 'photo') return 'PHOTO';
  if (rule.documentKey === 'signature') return 'SIGNATURE';
  return rule.fulfillment as DocumentRule['preparationMethod'];
}

const PRINTED_KB_RANGE = /^(\d+(?:\.\d+)?)\s*[–-]\s*(\d+(?:\.\d+)?)\s*kB$/i;

/** Parse a printed range such as "10–200 kB" into its endpoints, or null if unparseable. */
function printedKbBounds(sourceValueText: string | null | undefined): { min: number; max: number } | null {
  if (!sourceValueText) return null;
  const match = PRINTED_KB_RANGE.exec(sourceValueText.trim());
  if (!match) return null;
  const min = Number(match[1]);
  const max = Number(match[2]);
  return Number.isFinite(min) && Number.isFinite(max) && min > 0 && max >= min ? { min, max } : null;
}

/**
 * Owner decision 2026-12-06 (Option B): an UNRESOLVED file-size check whose
 * printed range parses becomes a MACHINE check enforcing that range, read
 * literally as 1 kB = 1,000 bytes. Unparseable ranges stay UNRESOLVED.
 */
function enforcePrintedSize(check: DraftCheck): DraftCheck {
  if (check.field !== 'FILE_BYTES' || check.kind !== 'UNRESOLVED') return check;
  const bounds = printedKbBounds(check.sourceValueText);
  if (!bounds) return check;
  return {
    ...check,
    kind: 'MACHINE',
    value: { unit: 'kB', min: bounds.min, max: bounds.max, minInclusive: true, maxInclusive: true },
  } as unknown as DraftCheck;
}

export const JEE_MAIN_PROFILE = {
  // Local draft identifiers only — these are not database profile/version ids
  // and are never sent to the Model B API.
  profileId: 'jee-main-2027-session-1-draft',
  versionId: 'draft',
  scope: draft.scope,
  rules: draft.rules.map((rule) => ({
    ...rule,
    checks: rule.checks.map(enforcePrintedSize),
    preparationMethod: preparationMethod(rule),
  })),
  sources: draft.evidence.map((source) => ({
    key: source.key,
    url: source.url,
    title: source.title,
    locator: source.locator,
    editionOrCorrigendum: source.editionOrCorrigendum,
    publicationDate: null,
  })),
  limitations: draft.issues.map((issue) => ({
    issueKey: issue.issueKey,
    publicExplanation: issue.publicExplanation,
  })),
} as unknown as ActiveProfile;

export const JEE_MAIN_SCOPE_LABEL = 'JEE Main 2027 · Session 1 (January) · Online application';

/** The printed size range for a rule, exactly as published (e.g. "10–200 kB"), or null. */
export function printedSizeRange(rule: DocumentRule): string | null {
  const size = rule.checks.find((check) => check.field === 'FILE_BYTES');
  return size?.sourceValueText ?? null;
}

/** The enforced kB endpoints of a rule's file-size check, or null when it has none. */
function enforcedKbBounds(rule: DocumentRule): { min: number; max: number } | null {
  const size = rule.checks.find((check) => check.field === 'FILE_BYTES');
  if (!size || size.kind !== 'MACHINE' || !size.value || typeof size.value !== 'object'
    || Array.isArray(size.value)) return null;
  const value = size.value as Record<string, unknown>;
  if (value.unit !== 'kB' || typeof value.min !== 'number' || typeof value.max !== 'number') return null;
  return { min: value.min, max: value.max };
}

/**
 * The one unresolved technicality of Option B, in plain English: sizes are
 * enforced counting 1 kB as 1,000 bytes, but NTA does not define whether its
 * portal counts 1 kB as 1,000 or 1,024 bytes. Returns a warning when a file
 * falls in the narrow band where the two readings disagree — just above the
 * enforced minimum's 1,000-byte reading but below its 1,024-byte reading, or
 * just above the enforced maximum's 1,000-byte reading but within its
 * 1,024-byte reading — and null everywhere else. The warning never claims
 * the portal will accept or reject the file.
 */
export function sizeBoundaryWarning(rule: DocumentRule, sizeBytes: number): string | null {
  const bounds = enforcedKbBounds(rule);
  if (!bounds || !Number.isFinite(sizeBytes) || sizeBytes < 0) return null;
  const { min, max } = bounds;
  const range = printedSizeRange(rule) ?? `${min}–${max} kB`;
  if (sizeBytes >= min * 1000 && sizeBytes < min * 1024) {
    return `Your file is inside the printed ${range} range as counted on this page `
      + '(1 kB = 1,000 bytes), but it is very close to the lower limit. NTA does not say '
      + 'whether its portal counts 1 kB as 1,000 or 1,024 bytes; on the 1,024-byte '
      + 'reading this file would fall below the minimum. To be safe, make the file a '
      + 'little larger so it sits comfortably inside the printed range.';
  }
  if (sizeBytes > max * 1000 && sizeBytes <= max * 1024) {
    return `Your file is above the printed ${range} limit as counted on this page `
      + '(1 kB = 1,000 bytes). NTA does not say whether its portal counts 1 kB as '
      + '1,000 or 1,024 bytes, and this page cannot promise the portal would accept '
      + `it. To be safe, reduce the file to ${(max * 1000).toLocaleString('en-US')} bytes or less.`;
  }
  return null;
}

/** The published format wording for a rule (e.g. "JPG/JPEG", "PDF"), or null. */
export function printedFormat(rule: DocumentRule): string | null {
  const format = rule.checks.find((check) => check.field === 'FORMAT');
  return format?.sourceValueText ?? null;
}

/** Official sources that support a given rule, resolved through its checks' evidence keys. */
export function sourcesForRule(profile: ActiveProfile, rule: DocumentRule) {
  const keys = new Set(rule.checks.flatMap((check) => check.evidenceKeys));
  return profile.sources.filter((source) => keys.has(source.key));
}
