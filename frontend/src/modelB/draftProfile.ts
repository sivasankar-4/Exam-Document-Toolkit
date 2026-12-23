import type { ActiveProfile, DocumentRule } from './api';

/**
 * General adapter from a researched requirement draft (docs/*.json) to the
 * ActiveProfile shape the combined exam page renders.
 *
 * This generalizes frontend/src/modelB/jeeMainProfile.ts, which hand-built
 * the JEE Main profile from its draft. Every profile produced here comes
 * from a draft researched against the authority's official notification or
 * bulletin; the adapter never invents values — a printed value that cannot
 * be parsed stays exactly as researched (UNRESOLVED), and a document the
 * research does not mention does not appear.
 *
 * File sizes (owner decision 2026-12-06 — "Option B", approved for JEE Main
 * and generalized to all wired sections on the owner's 2026-12-07
 * instruction to finish all sections the same way): an UNRESOLVED FILE_BYTES
 * check whose printed range parses becomes a MACHINE check enforcing that
 * range, endpoints included, read literally with 1 kB = 1,000 bytes —
 * matching the shared policy engine's unit table. What remains unresolved
 * is only the byte definition itself: the authorities do not say whether
 * their portals count 1 kB as 1,000 or 1,024 bytes. That single ambiguity is
 * surfaced to applicants as a boundary warning (see `sizeBoundaryWarning`)
 * for files in the narrow band where the two readings disagree.
 *
 * These are researched drafts rendered as static frontend data. They are
 * NOT Model B activations: no profile has been imported, independently
 * approved or activated through Model B, and the Model B feature gate is
 * untouched. When a real profile is activated for a scope, remove the
 * static entry and let the gated journey serve it.
 */

/** Structural shape of a researched draft file (docs/*.json). */
export interface DraftCheckInput {
  checkKey: string;
  kind: string;
  field: string;
  enforcement: string;
  value: unknown;
  sourceValueText?: string | null;
  evidenceKeys: string[];
}

export interface DraftRuleInput {
  documentKey: string;
  label: string;
  requiredness: string;
  fulfillment: string;
  preparationMethod?: string;
  instructions: string;
  condition: { questionKey: string; operator: string; value: boolean | string } | null;
  checks: DraftCheckInput[];
}

export interface RequirementDraftInput {
  scope: { examSlug: string; cycleKey: string; sessionKey: string; stageKey: string };
  rules: DraftRuleInput[];
  evidence: ReadonlyArray<{
    key: string;
    url: string;
    title: string;
    locator: string;
    editionOrCorrigendum: string;
  }>;
  issues: ReadonlyArray<{ issueKey: string; publicExplanation: string }>;
}

const TOOLKIT_METHOD_BY_DOCUMENT: Readonly<Record<string, DocumentRule['preparationMethod']>> = {
  photo: 'PHOTO',
  signature: 'SIGNATURE',
  'thumb-impression': 'THUMB_IMPRESSION',
  thumb: 'THUMB_IMPRESSION',
  'handwritten-declaration': 'DECLARATION',
  declaration: 'DECLARATION',
};

function preparationMethodFor(rule: DraftRuleInput): DocumentRule['preparationMethod'] {
  if (rule.preparationMethod) return rule.preparationMethod as DocumentRule['preparationMethod'];
  if (rule.fulfillment === 'OFFICIAL_PORTAL') return 'OFFICIAL_PORTAL';
  if (rule.fulfillment === 'EXTERNAL_FILE') return 'EXTERNAL_FILE';
  return TOOLKIT_METHOD_BY_DOCUMENT[rule.documentKey] ?? 'PDF';
}

export interface PrintedKbBounds { min: number | null; max: number; maxInclusive: boolean }

const PRINTED_KB_RANGE = /^(\d+(?:\.\d+)?)\s*(?:kb)?\s*(?:[–-]|\bto\b)\s*(\d+(?:\.\d+)?)\s*kb$/i;
const PRINTED_KB_MAX_ONLY = /^(?:not exceeding|up to)\s*(\d+(?:\.\d+)?)\s*kb$/i;
// Strict upper bound, possibly inside a sentence ("File size should be less
// than 400 KB."). "not less than" is a minimum, never an exclusive maximum.
const PRINTED_KB_EXCLUSIVE_MAX = /(?<!\bnot\s)(?:less than|below|under)\s*(\d+(?:\.\d+)?)\s*kb\b/i;

/**
 * Parse a printed size limit into kB endpoints, or null if the text is not
 * a supported pattern. Supported: "10–200 kB", "10 to 20 KB", "20kb–50 kb",
 * "20 KB – 50 KB" (any case, en dash or hyphen), the inclusive max-only
 * forms "not exceeding 500 KB" / "up to 500 KB" (min null), and the strict
 * max-only forms "less than 400 KB" / "below 400 KB" / "under 400 KB"
 * (min null, maxInclusive false — 400,000 bytes fails a "less than 400 KB"
 * limit, 399,999 passes). Anything else — most importantly wording like
 * "Not stated in the examination notice" — returns null so the check stays
 * UNRESOLVED. Never guess.
 */
export function parsePrintedKbBounds(sourceValueText: string | null | undefined): PrintedKbBounds | null {
  if (!sourceValueText) return null;
  const text = sourceValueText.trim();
  const range = PRINTED_KB_RANGE.exec(text);
  if (range) {
    const min = Number(range[1]);
    const max = Number(range[2]);
    return Number.isFinite(min) && Number.isFinite(max) && min > 0 && max >= min
      ? { min, max, maxInclusive: true } : null;
  }
  const maxOnly = PRINTED_KB_MAX_ONLY.exec(text);
  if (maxOnly) {
    const max = Number(maxOnly[1]);
    return Number.isFinite(max) && max > 0 ? { min: null, max, maxInclusive: true } : null;
  }
  const exclusiveMax = PRINTED_KB_EXCLUSIVE_MAX.exec(text);
  if (exclusiveMax) {
    const max = Number(exclusiveMax[1]);
    return Number.isFinite(max) && max > 0 ? { min: null, max, maxInclusive: false } : null;
  }
  return null;
}

/**
 * Owner's Option B, generalized: an UNRESOLVED file-size check whose
 * printed limit parses becomes a MACHINE check enforcing that limit, read
 * literally as 1 kB = 1,000 bytes. Unparseable limits stay UNRESOLVED.
 *
 * Max-only limits omit `minInclusive`: the policy engine treats a null
 * endpoint with a stated inclusivity as unparseable (its range comes back
 * null), which would silently disable the cap. With the flag absent the
 * engine enforces "at most max", which is what the notification prints.
 */
function enforcePrintedSize(check: DraftCheckInput): DraftCheckInput {
  if (check.field !== 'FILE_BYTES' || check.kind !== 'UNRESOLVED') return check;
  const bounds = parsePrintedKbBounds(check.sourceValueText);
  if (!bounds) return check;
  const value = bounds.min === null
    ? { unit: 'kB', min: null, max: bounds.max, maxInclusive: bounds.maxInclusive }
    : { unit: 'kB', min: bounds.min, max: bounds.max, minInclusive: true, maxInclusive: bounds.maxInclusive };
  return { ...check, kind: 'MACHINE', value };
}

/** Build the renderable profile for one researched draft. */
export function profileFromDraft(
  draft: RequirementDraftInput, profileId: string,
  alternative?: { documentKey: string; replaces: string },
): ActiveProfile {
  return {
    // Local draft identifiers only — these are not database profile/version
    // ids and are never sent to the Model B API.
    profileId,
    versionId: 'draft',
    scope: draft.scope,
    rules: draft.rules.map((rule) => ({
      ...rule,
      ...(rule.documentKey === alternative?.documentKey ? { replaces: alternative.replaces } : {}),
      checks: rule.checks.map(enforcePrintedSize),
      preparationMethod: preparationMethodFor(rule),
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
}

/** The printed size range for a rule, exactly as published (e.g. "10–200 kB"), or null. */
export function printedSizeRange(rule: DocumentRule): string | null {
  const size = rule.checks.find((check) => check.field === 'FILE_BYTES');
  return size?.sourceValueText ?? null;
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

/** The enforced kB endpoints of a rule's file-size check, or null when it has none. */
function enforcedKbBounds(rule: DocumentRule): PrintedKbBounds | null {
  const size = rule.checks.find((check) => check.field === 'FILE_BYTES');
  if (!size || size.kind !== 'MACHINE' || !size.value || typeof size.value !== 'object'
    || Array.isArray(size.value)) return null;
  const value = size.value as Record<string, unknown>;
  if (value.unit !== 'kB' || typeof value.max !== 'number') return null;
  return {
    min: typeof value.min === 'number' ? value.min : null,
    max: value.max,
    maxInclusive: value.maxInclusive !== false,
  };
}

/**
 * The one unresolved technicality of Option B, in plain English: sizes are
 * enforced counting 1 kB as 1,000 bytes, but the official instructions do
 * not define whether the portal counts 1 kB as 1,000 or 1,024 bytes.
 * Returns a warning when a file falls in the narrow band where the two
 * readings disagree — just above the enforced minimum's 1,000-byte reading
 * but below its 1,024-byte reading, or just above the enforced maximum's
 * 1,000-byte reading but within its 1,024-byte reading — and null
 * everywhere else. The warning never claims the portal will accept or
 * reject the file.
 */
export function sizeBoundaryWarning(rule: DocumentRule, sizeBytes: number): string | null {
  const bounds = enforcedKbBounds(rule);
  if (!bounds || !Number.isFinite(sizeBytes) || sizeBytes < 0) return null;
  const { min, max } = bounds;
  const range = printedSizeRange(rule) ?? (min === null ? `up to ${max} kB` : `${min}–${max} kB`);
  if (min !== null && sizeBytes >= min * 1000 && sizeBytes < min * 1024) {
    return `Your file is inside the printed ${range} range as counted on this page `
      + '(1 kB = 1,000 bytes), but it is very close to the lower limit. The official '
      + 'instructions do not say whether the portal counts 1 kB as 1,000 or 1,024 '
      + 'bytes; on the 1,024-byte reading this file would fall below the minimum. '
      + 'To be safe, make the file a little larger so it sits comfortably inside the printed range.';
  }
  // Exclusive limits ("less than 400 KB") enforce one byte below the printed
  // maximum as counted here, and the 1,024-byte reading is strict too.
  const enforcedMaxBytes = bounds.maxInclusive ? Math.floor(max * 1000) : Math.ceil(max * 1000) - 1;
  const maxBytes1024 = bounds.maxInclusive ? Math.floor(max * 1024) : Math.ceil(max * 1024) - 1;
  if (sizeBytes > enforcedMaxBytes && sizeBytes <= maxBytes1024) {
    return `Your file is above the printed ${range} limit as counted on this page `
      + '(1 kB = 1,000 bytes). The official instructions do not say whether the '
      + 'portal counts 1 kB as 1,000 or 1,024 bytes, and this page cannot promise '
      + `the portal would accept it. To be safe, reduce the file to ${enforcedMaxBytes.toLocaleString('en-US')} bytes or less.`;
  }
  return null;
}
