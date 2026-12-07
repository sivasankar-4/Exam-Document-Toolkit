import draft from '../../../docs/jee-main-2027-session-1.draft.json';
import type { ActiveProfile, DocumentRule } from './api';

// The display/warning helpers are generic over any researched draft and
// live in draftProfile.ts; they are re-exported here so existing imports
// from this module keep working.
export { printedFormat, printedSizeRange, sizeBoundaryWarning, sourcesForRule } from './draftProfile';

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

// Owner ruling, 2026-12-07: JEE requirements are the same for every
// session, so the site presents the exam simply as "JEE Main" — no
// session or cycle wording in anything the user sees. The research
// scope itself (2027, Session 1) stays recorded in the draft JSON and
// in this module's comments, where it belongs.
export const JEE_MAIN_SCOPE_LABEL = 'JEE Main';
