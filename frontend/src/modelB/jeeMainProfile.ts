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
 * - The file-size checks stay kind UNRESOLVED with value null, exactly as
 *   researched: NTA prints ranges in kB but does not define the byte
 *   multiplier, endpoint inclusion or rounding (PROJECT_STATUS.md, "Official
 *   byte-boundary follow-up (2026-12-05): UNRESOLVED"). The shared policy
 *   engine therefore never marks a JEE file fully ready and never builds a
 *   ready ZIP for this scope. Do not convert the printed ranges into numeric
 *   byte bounds here.
 * - No pixel dimensions are recorded for the photo or signature because the
 *   bulletin research states none. Do not add dimensions from other sources.
 */

type DraftRule = (typeof draft.rules)[number];

function preparationMethod(rule: DraftRule): DocumentRule['preparationMethod'] {
  if (rule.documentKey === 'photo') return 'PHOTO';
  if (rule.documentKey === 'signature') return 'SIGNATURE';
  return rule.fulfillment as DocumentRule['preparationMethod'];
}

export const JEE_MAIN_PROFILE = {
  // Local draft identifiers only — these are not database profile/version ids
  // and are never sent to the Model B API.
  profileId: 'jee-main-2027-session-1-draft',
  versionId: 'draft',
  scope: draft.scope,
  rules: draft.rules.map((rule) => ({ ...rule, preparationMethod: preparationMethod(rule) })),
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
