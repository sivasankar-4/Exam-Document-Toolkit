import type { ActiveProfile, DocumentRule } from './api';
import type { MachineResults } from './policy';
import { JEE_MAIN_PROFILE, JEE_MAIN_SCOPE_LABEL } from './jeeMainProfile';
import {
  JEE_NOT_SURE, jeeConditionPrompts, jeeFormatFeedback, jeePortalProgressKey,
} from './jeeSessionOne';

/**
 * Registry of exams that have a researched requirement profile on this site.
 *
 * The combined exam page (pages/ExamProfilePage.tsx) is fully data-driven
 * from one of these entries: it renders the prepare workspace and the
 * requirements list for whatever profile the entry carries. To give another
 * exam the same one-page flow, research its requirements, build its profile
 * module the way jeeMainProfile.ts does, and add ONE entry here — the routes
 * (/exams/<slug>, /exams/<slug>/requirements, /exams/<slug>/prepare) are
 * generated from this list in App.tsx, and no page code changes are needed.
 *
 * Exams without an entry keep their existing behaviour. Never add an entry
 * without researched, source-backed requirement data — an entry with
 * invented requirements would publish false specifications.
 */
export interface ExamProfileEntry {
  /** URL slug: the combined page lives at /exams/<slug>. */
  slug: string;
  /** The requirement profile (rules, sources, limitations) the page renders. */
  profile: ActiveProfile;
  /** Human-readable scope line shown under the page heading. */
  scopeLabel: string;
  /** Page heading, e.g. "Prepare your JEE Main documents". */
  pageHeading: string;
  /** Short exam name used in the requirements section, e.g. "JEE Main 2027". */
  examName: string;
  /** Exam authority short name, e.g. "NTA". */
  authorityName: string;
  /** Where the exam category lives, for the back link at the top of the page. */
  categoryPath: string;
  categoryLabel: string;
  /** Official portal where portal-only steps are completed. */
  portalUrl: string;
  /** Official exam website linked from the honesty note. */
  officialSiteUrl: string;
  officialSiteLabel: string;
  /** What the requirements were researched from, for the honesty note. */
  sourceDescription: string;
  /** File name for the Download All ZIP. */
  zipFileName: string;
  /** Preset identifier passed to the photo/signature tools. */
  toolPreset: string;
  /** Footer note explaining exactly what the on-page checks do and do not prove. */
  checksNote: string;
  /** Prompts for the profile's applicability questions, keyed by questionKey. */
  conditionPrompts: Readonly<Record<string, string>>;
  /** Sentinel answer value for "not sure" on applicability questions. */
  notSureValue: string;
  /** Confirmation-state key for self-reported portal-step progress. */
  portalProgressKey: (documentKey: string) => string;
  /** Plain-English format feedback line for a chosen file. */
  formatFeedback: (rule: DocumentRule, file?: File, result?: MachineResults) => string;
}

const JEE_MAIN_ENTRY: ExamProfileEntry = {
  slug: 'jee-main',
  profile: JEE_MAIN_PROFILE,
  scopeLabel: JEE_MAIN_SCOPE_LABEL,
  pageHeading: 'Prepare your JEE Main documents',
  examName: 'JEE Main 2027',
  authorityName: 'NTA',
  categoryPath: '/exams/category/jee',
  categoryLabel: 'JEE category',
  portalUrl: 'https://jeemain.nta.nic.in/',
  officialSiteUrl: 'https://jeemain.nta.nic.in/',
  officialSiteLabel: 'official JEE Main website',
  sourceDescription: 'the official NTA JEE Main 2027 Information Bulletin (Step 2) and the official NTA FAQ',
  zipFileName: 'jee-main-2027-session-1-documents.zip',
  toolPreset: 'jee-main-2027-session-1',
  checksNote: 'Checks cover format, readability and size against the ranges printed in the official bulletin (1 kB = 1,000 bytes). A checked file is not a guarantee of acceptance by NTA.',
  conditionPrompts: jeeConditionPrompts,
  notSureValue: JEE_NOT_SURE,
  portalProgressKey: jeePortalProgressKey,
  formatFeedback: jeeFormatFeedback,
};

export const EXAM_PROFILE_ENTRIES: readonly ExamProfileEntry[] = [JEE_MAIN_ENTRY];

export function profileEntryForSlug(slug: string): ExamProfileEntry | undefined {
  return EXAM_PROFILE_ENTRIES.find((entry) => entry.slug === slug);
}
