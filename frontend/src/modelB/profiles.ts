import appscGroup1Draft from '../../../docs/appsc-group-1-2026-draft.json';
import dsssbDraft from '../../../docs/dsssb-06-2026-draft.json';
import ibpsPoDraft from '../../../docs/ibps-po-crp-po-mt-xvi-draft.json';
import sscCglDraft from '../../../docs/ssc-cgl-2026-draft.json';
import upscCdsDraft from '../../../docs/upsc-cds-1-2027-draft.json';
import type { ActiveProfile, DocumentRule } from './api';
import type { MachineResults } from './policy';
import { profileFromDraft } from './draftProfile';
import { NOT_SURE, genericFormatFeedback, portalProgressKeyFor } from './genericSupport';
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
  // Owner decision 2026-12-07: JEE has no category step (one exam, one page),
  // so the back link goes to the full exam index — pointing it at the JEE
  // category URL would only bounce back here via the redirect.
  categoryPath: '/exams',
  categoryLabel: 'All examinations',
  portalUrl: 'https://jeemain.nta.nic.in/',
  officialSiteUrl: 'https://jeemain.nta.nic.in/',
  officialSiteLabel: 'official JEE Main website',
  sourceDescription: 'the official NTA JEE Main 2027 Information Bulletin (Step 2) and the official NTA FAQ',
  zipFileName: 'jee-main-documents.zip',
  toolPreset: 'jee-main-2027-session-1',
  checksNote: 'Checks cover format, readability and size against the ranges printed in the official bulletin (1 kB = 1,000 bytes). A checked file is not a guarantee of acceptance by NTA.',
  conditionPrompts: jeeConditionPrompts,
  notSureValue: JEE_NOT_SURE,
  portalProgressKey: jeePortalProgressKey,
  formatFeedback: jeeFormatFeedback,
};

const SSC_CGL_ENTRY: ExamProfileEntry = {
  slug: 'ssc-cgl',
  profile: profileFromDraft(sscCglDraft, 'ssc-cgl-2026-draft'),
  scopeLabel: 'SSC CGL 2026 · Online application',
  pageHeading: 'Prepare your SSC CGL 2026 documents',
  examName: 'SSC CGL 2026',
  authorityName: 'SSC',
  categoryPath: '/exams/category/ssc',
  categoryLabel: 'SSC category',
  portalUrl: 'https://ssc.gov.in/',
  officialSiteUrl: 'https://ssc.gov.in/',
  officialSiteLabel: 'official SSC website',
  sourceDescription: 'the official SSC CGL 2026 examination notice',
  zipFileName: 'ssc-cgl-2026-documents.zip',
  toolPreset: 'ssc-cgl-2026',
  checksNote: 'Checks cover format, readability and size against the ranges printed in the official notice (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by SSC.',
  conditionPrompts: {
    'disability-certificate-applies': 'Do you need to upload a Certificate of Disability?',
    'thumb-impression-applies': 'Are you uploading a thumb impression instead of a signature?',
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ssc-cgl'),
  formatFeedback: genericFormatFeedback,
};

const UPSC_CDS_ENTRY: ExamProfileEntry = {
  slug: 'upsc-cds',
  profile: profileFromDraft(upscCdsDraft, 'upsc-cds-2027-draft'),
  scopeLabel: 'UPSC CDS (I) 2027 · Online application',
  pageHeading: 'Prepare your UPSC CDS (I) 2027 documents',
  examName: 'UPSC CDS (I) 2027',
  authorityName: 'UPSC',
  categoryPath: '/exams/category/upsc',
  categoryLabel: 'UPSC category',
  portalUrl: 'https://upsconline.nic.in/',
  officialSiteUrl: 'https://upsc.gov.in/',
  officialSiteLabel: 'official UPSC website',
  sourceDescription: 'the official UPSC CDS (I) 2027 examination notice (No. 4/2027-CDS-I)',
  zipFileName: 'upsc-cds-1-2027-documents.zip',
  toolPreset: 'upsc-cds-1-2027',
  checksNote: 'Checks cover format, readability and size against the ranges printed in the official notice (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by UPSC.',
  conditionPrompts: {},
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('upsc-cds'),
  formatFeedback: genericFormatFeedback,
};

const IBPS_PO_ENTRY: ExamProfileEntry = {
  slug: 'ibps-po',
  profile: profileFromDraft(ibpsPoDraft, 'ibps-po-crp-po-mt-xvi-draft'),
  scopeLabel: 'IBPS PO/MT-XVI · Online application',
  pageHeading: 'Prepare your IBPS PO/MT-XVI documents',
  examName: 'IBPS PO/MT-XVI',
  authorityName: 'IBPS',
  categoryPath: '/exams/category/banking',
  categoryLabel: 'Banking category',
  portalUrl: 'https://www.ibps.in/',
  officialSiteUrl: 'https://www.ibps.in/',
  officialSiteLabel: 'official IBPS website',
  sourceDescription: 'the official IBPS CRP PO/MT-XVI detailed notification (Annexure III)',
  zipFileName: 'ibps-po-documents.zip',
  toolPreset: 'ibps-po-crp-xvi',
  checksNote: 'Checks cover format, readability and size against the ranges printed in the official notification (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by IBPS.',
  conditionPrompts: {
    'specified-disability-certificate-applies': 'Do you need to upload the specified disability certificate?',
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ibps-po'),
  formatFeedback: genericFormatFeedback,
};

const DSSSB_ENTRY: ExamProfileEntry = {
  slug: 'dsssb',
  profile: profileFromDraft(dsssbDraft, 'dsssb-06-2026-draft'),
  scopeLabel: 'DSSSB Advertisement 06/2026 · Online application',
  pageHeading: 'Prepare your DSSSB Advertisement 06/2026 documents',
  examName: 'DSSSB Advertisement 06/2026',
  authorityName: 'DSSSB',
  categoryPath: '/exams/category/other-government-exams',
  categoryLabel: 'Other Government Exams category',
  portalUrl: 'https://dsssbonline.nic.in/',
  officialSiteUrl: 'https://dsssb.delhi.gov.in/',
  officialSiteLabel: 'official DSSSB website',
  sourceDescription: 'the official DSSSB Advertisement No. 06/2026',
  zipFileName: 'dsssb-06-2026-documents.zip',
  toolPreset: 'dsssb-06-2026',
  checksNote: 'Checks cover format, readability and size against the ranges printed in the official advertisement (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by DSSSB.',
  conditionPrompts: {
    'scanned-id-proof-applies': 'Will you upload a scanned photo identity proof?',
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('dsssb'),
  formatFeedback: genericFormatFeedback,
};

const APPSC_GROUP_1_ENTRY: ExamProfileEntry = {
  slug: 'appsc-group-1',
  profile: profileFromDraft(appscGroup1Draft, 'appsc-group-1-2026-draft'),
  scopeLabel: 'APPSC Group-I 2026 · Online application',
  pageHeading: 'Prepare your APPSC Group-I 2026 documents',
  examName: 'APPSC Group-I 2026',
  authorityName: 'APPSC',
  categoryPath: '/exams/category/state-psc',
  categoryLabel: 'State PSC category',
  portalUrl: 'https://psc.ap.gov.in/',
  officialSiteUrl: 'https://psc.ap.gov.in/',
  officialSiteLabel: 'official APPSC website',
  sourceDescription: 'the official APPSC Group-I Notification No. 07/2026',
  zipFileName: 'appsc-group-1-2026-documents.zip',
  toolPreset: 'appsc-group-1-2026',
  checksNote: 'Checks cover format, readability and size against the ranges printed in the official notification (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by APPSC.',
  conditionPrompts: {
    'scribe-applies': 'Do you need a scribe because of a disability?',
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('appsc-group-1'),
  formatFeedback: genericFormatFeedback,
};

export const EXAM_PROFILE_ENTRIES: readonly ExamProfileEntry[] = [
  JEE_MAIN_ENTRY,
  SSC_CGL_ENTRY,
  UPSC_CDS_ENTRY,
  IBPS_PO_ENTRY,
  DSSSB_ENTRY,
  APPSC_GROUP_1_ENTRY,
];

export function profileEntryForSlug(slug: string): ExamProfileEntry | undefined {
  return EXAM_PROFILE_ENTRIES.find((entry) => entry.slug === slug);
}
