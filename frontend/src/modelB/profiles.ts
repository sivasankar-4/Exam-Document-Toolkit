import appscGroup1Draft from '../../../docs/appsc-group-1-2026-draft.json';
import dsssbDraft from '../../../docs/dsssb-06-2026-draft.json';
import ibpsClerkDraft from '../../../docs/ibps-clerk-crp-csa-xvi-draft.json';
import ibpsPoDraft from '../../../docs/ibps-po-crp-po-mt-xvi-draft.json';
import ibpsRrbClerkDraft from '../../../docs/ibps-rrb-clerk-crp-rrbs-xv-draft.json';
import ibpsRrbPoDraft from '../../../docs/ibps-rrb-po-crp-rrb-xv-draft.json';
import rrbAlpDraft from '../../../docs/rrb-alp-cen-01-2026-draft.json';
import sbiClerkDraft from '../../../docs/sbi-clerk-2026-draft.json';
import sbiPoDraft from '../../../docs/sbi-po-2026-draft.json';
import sscCglDraft from '../../../docs/ssc-cgl-2026-draft.json';
import sscChslDraft from '../../../docs/ssc-chsl-2026-draft.json';
import sscCpoDraft from '../../../docs/ssc-cpo-2026-draft.json';
import sscJeDraft from '../../../docs/ssc-je-2026-draft.json';
import sscJhtDraft from '../../../docs/ssc-jht-2026-draft.json';
import sscSelectionPostDraft from '../../../docs/ssc-selection-post-phase-14-2026-draft.json';
import sscStenographerDraft from '../../../docs/ssc-stenographer-2026-draft.json';
import upscCdsDraft from '../../../docs/upsc-cds-1-2027-draft.json';
import upscNdaDraft from '../../../docs/upsc-nda-1-2027-draft.json';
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

const SSC_CHECKS_NOTE = 'Checks cover format, readability and size against the ranges printed in the official notice (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by SSC.';
const SSC_DISABILITY_PROMPT = 'Do you need to upload a Certificate of Disability?';
const SSC_THUMB_PROMPT = 'Are you uploading a thumb impression instead of a signature?';

const SSC_CHSL_ENTRY: ExamProfileEntry = {
  slug: 'ssc-chsl',
  profile: profileFromDraft(sscChslDraft, 'ssc-chsl-2026-draft'),
  scopeLabel: 'SSC CHSL 2026 · Online application',
  pageHeading: 'Prepare your SSC CHSL 2026 documents',
  examName: 'SSC CHSL 2026',
  authorityName: 'SSC',
  categoryPath: '/exams/category/ssc',
  categoryLabel: 'SSC category',
  portalUrl: 'https://ssc.gov.in/',
  officialSiteUrl: 'https://ssc.gov.in/',
  officialSiteLabel: 'official SSC website',
  sourceDescription: 'the official SSC CHSL 2026 examination notice',
  zipFileName: 'ssc-chsl-2026-documents.zip',
  toolPreset: 'ssc-chsl-2026',
  checksNote: SSC_CHECKS_NOTE,
  conditionPrompts: {
    'disability-certificate-applies': SSC_DISABILITY_PROMPT,
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ssc-chsl'),
  formatFeedback: genericFormatFeedback,
};

const SSC_SELECTION_POST_ENTRY: ExamProfileEntry = {
  slug: 'ssc-selection-post',
  profile: profileFromDraft(sscSelectionPostDraft, 'ssc-selection-post-phase-14-2026-draft'),
  scopeLabel: 'SSC Selection Post Phase 14 · 2026 · Online application',
  pageHeading: 'Prepare your SSC Selection Post Phase 14 documents',
  examName: 'SSC Selection Post Phase 14 (2026)',
  authorityName: 'SSC',
  categoryPath: '/exams/category/ssc',
  categoryLabel: 'SSC category',
  portalUrl: 'https://ssc.gov.in/',
  officialSiteUrl: 'https://ssc.gov.in/',
  officialSiteLabel: 'official SSC website',
  sourceDescription: 'the official SSC Selection Post Phase-XIV 2026 notice',
  zipFileName: 'ssc-selection-post-phase-14-2026-documents.zip',
  toolPreset: 'ssc-selection-post-phase-14-2026',
  checksNote: SSC_CHECKS_NOTE,
  conditionPrompts: {
    'disability-certificate-applies': SSC_DISABILITY_PROMPT,
    'thumb-impression-applies': SSC_THUMB_PROMPT,
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ssc-selection-post'),
  formatFeedback: genericFormatFeedback,
};

const SSC_STENOGRAPHER_ENTRY: ExamProfileEntry = {
  slug: 'ssc-stenographer',
  profile: profileFromDraft(sscStenographerDraft, 'ssc-stenographer-2026-draft'),
  scopeLabel: 'SSC Stenographer Grade C & D 2026 · Online application',
  pageHeading: 'Prepare your SSC Stenographer 2026 documents',
  examName: 'SSC Stenographer Grade C & D 2026',
  authorityName: 'SSC',
  categoryPath: '/exams/category/ssc',
  categoryLabel: 'SSC category',
  portalUrl: 'https://ssc.gov.in/',
  officialSiteUrl: 'https://ssc.gov.in/',
  officialSiteLabel: 'official SSC website',
  sourceDescription: 'the official SSC Stenographer Grade C & D 2026 examination notice',
  zipFileName: 'ssc-stenographer-2026-documents.zip',
  toolPreset: 'ssc-stenographer-2026',
  checksNote: SSC_CHECKS_NOTE,
  conditionPrompts: {
    'disability-certificate-applies': SSC_DISABILITY_PROMPT,
    'thumb-impression-applies': SSC_THUMB_PROMPT,
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ssc-stenographer'),
  formatFeedback: genericFormatFeedback,
};

const SSC_JE_ENTRY: ExamProfileEntry = {
  slug: 'ssc-je',
  profile: profileFromDraft(sscJeDraft, 'ssc-je-2026-draft'),
  scopeLabel: 'SSC JE 2026 · Online application',
  pageHeading: 'Prepare your SSC JE 2026 documents',
  examName: 'SSC JE 2026',
  authorityName: 'SSC',
  categoryPath: '/exams/category/ssc',
  categoryLabel: 'SSC category',
  portalUrl: 'https://ssc.gov.in/',
  officialSiteUrl: 'https://ssc.gov.in/',
  officialSiteLabel: 'official SSC website',
  sourceDescription: 'the official SSC Junior Engineer 2026 examination notice',
  zipFileName: 'ssc-je-2026-documents.zip',
  toolPreset: 'ssc-je-2026',
  checksNote: SSC_CHECKS_NOTE,
  conditionPrompts: {
    'disability-certificate-applies': SSC_DISABILITY_PROMPT,
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ssc-je'),
  formatFeedback: genericFormatFeedback,
};

const SSC_JHT_ENTRY: ExamProfileEntry = {
  slug: 'ssc-jht',
  profile: profileFromDraft(sscJhtDraft, 'ssc-jht-2026-draft'),
  scopeLabel: 'SSC Combined Hindi Translators 2026 · Online application',
  pageHeading: 'Prepare your SSC Combined Hindi Translators 2026 documents',
  examName: 'SSC Combined Hindi Translators 2026',
  authorityName: 'SSC',
  categoryPath: '/exams/category/ssc',
  categoryLabel: 'SSC category',
  portalUrl: 'https://ssc.gov.in/',
  officialSiteUrl: 'https://ssc.gov.in/',
  officialSiteLabel: 'official SSC website',
  sourceDescription: 'the official SSC Combined Hindi Translators 2026 examination notice',
  zipFileName: 'ssc-jht-2026-documents.zip',
  toolPreset: 'ssc-jht-2026',
  checksNote: SSC_CHECKS_NOTE,
  conditionPrompts: {
    'disability-certificate-applies': SSC_DISABILITY_PROMPT,
    'thumb-impression-applies': SSC_THUMB_PROMPT,
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ssc-jht'),
  formatFeedback: genericFormatFeedback,
};

const SSC_CPO_ENTRY: ExamProfileEntry = {
  slug: 'ssc-cpo',
  profile: profileFromDraft(sscCpoDraft, 'ssc-cpo-2026-draft'),
  scopeLabel: 'SSC CPO 2026 · Online application',
  pageHeading: 'Prepare your SSC CPO 2026 documents',
  examName: 'SSC CPO 2026',
  authorityName: 'SSC',
  categoryPath: '/exams/category/ssc',
  categoryLabel: 'SSC category',
  portalUrl: 'https://ssc.gov.in/',
  officialSiteUrl: 'https://ssc.gov.in/',
  officialSiteLabel: 'official SSC website',
  sourceDescription: 'the official SSC CPO 2026 examination notice (Sub-Inspector in Delhi Police and CAPFs)',
  zipFileName: 'ssc-cpo-2026-documents.zip',
  toolPreset: 'ssc-cpo-2026',
  checksNote: SSC_CHECKS_NOTE,
  conditionPrompts: {},
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ssc-cpo'),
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

const UPSC_NDA_ENTRY: ExamProfileEntry = {
  slug: 'upsc-nda',
  profile: profileFromDraft(upscNdaDraft, 'upsc-nda-1-2027-draft'),
  scopeLabel: 'UPSC NDA & NA (I) 2027 · Online application',
  pageHeading: 'Prepare your UPSC NDA & NA (I) 2027 documents',
  examName: 'UPSC NDA & NA (I) 2027',
  authorityName: 'UPSC',
  categoryPath: '/exams/category/upsc',
  categoryLabel: 'UPSC category',
  portalUrl: 'https://upsconline.nic.in/',
  officialSiteUrl: 'https://upsc.gov.in/',
  officialSiteLabel: 'official UPSC website',
  sourceDescription: 'the official UPSC NDA & NA (I) 2027 examination notice (No. 3/2027 NDA-I)',
  zipFileName: 'upsc-nda-1-2027-documents.zip',
  toolPreset: 'upsc-nda-1-2027',
  checksNote: 'Checks cover format, readability and size against the ranges printed in the official notice (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by UPSC.',
  conditionPrompts: {},
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('upsc-nda'),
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

const IBPS_CHECKS_NOTE = 'Checks cover format, readability and size against the ranges printed in the official notification (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by IBPS.';
const IBPS_SPECIFIED_DISABILITY_PROMPT = 'Do you need to upload the specified disability certificate?';

const IBPS_CLERK_ENTRY: ExamProfileEntry = {
  slug: 'ibps-clerk',
  profile: profileFromDraft(ibpsClerkDraft, 'ibps-clerk-crp-csa-xvi-draft'),
  scopeLabel: 'IBPS Clerk (CRP CSA-XVI) · Online application',
  pageHeading: 'Prepare your IBPS Clerk (CRP CSA-XVI) documents',
  examName: 'IBPS Clerk (CRP CSA-XVI)',
  authorityName: 'IBPS',
  categoryPath: '/exams/category/banking',
  categoryLabel: 'Banking category',
  portalUrl: 'https://www.ibps.in/',
  officialSiteUrl: 'https://www.ibps.in/',
  officialSiteLabel: 'official IBPS website',
  sourceDescription: 'the official IBPS CRP CSA-XVI detailed notification',
  zipFileName: 'ibps-clerk-documents.zip',
  toolPreset: 'ibps-clerk-crp-csa-xvi',
  checksNote: IBPS_CHECKS_NOTE,
  conditionPrompts: {
    'clause-k-ix-certificate-applies': 'Do you need to upload the Clause K(ix) disability certificate?',
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ibps-clerk'),
  formatFeedback: genericFormatFeedback,
};

const IBPS_RRB_PO_ENTRY: ExamProfileEntry = {
  slug: 'ibps-rrb-po',
  profile: profileFromDraft(ibpsRrbPoDraft, 'ibps-rrb-po-crp-rrb-xv-draft'),
  scopeLabel: 'IBPS RRB Officer (CRP RRBs-XV) · Online application',
  pageHeading: 'Prepare your IBPS RRB Officer (CRP RRBs-XV) documents',
  examName: 'IBPS RRB Officer (CRP RRBs-XV)',
  authorityName: 'IBPS',
  categoryPath: '/exams/category/banking',
  categoryLabel: 'Banking category',
  portalUrl: 'https://www.ibps.in/',
  officialSiteUrl: 'https://www.ibps.in/',
  officialSiteLabel: 'official IBPS website',
  sourceDescription: 'the official IBPS CRP RRBs-XV detailed notification',
  zipFileName: 'ibps-rrb-po-documents.zip',
  toolPreset: 'ibps-rrb-po-crp-rrbs-xv',
  checksNote: IBPS_CHECKS_NOTE,
  conditionPrompts: {
    'benchmark-disability-certificate-applies': 'Do you need to upload the benchmark disability certificate / UDID card?',
    'specified-disability-certificate-applies': IBPS_SPECIFIED_DISABILITY_PROMPT,
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ibps-rrb-po'),
  formatFeedback: genericFormatFeedback,
};

const IBPS_RRB_CLERK_ENTRY: ExamProfileEntry = {
  slug: 'ibps-rrb-clerk',
  profile: profileFromDraft(ibpsRrbClerkDraft, 'ibps-rrb-clerk-crp-rrbs-xv-draft'),
  scopeLabel: 'IBPS RRB Office Assistant (CRP RRBs-XV) · Online application',
  pageHeading: 'Prepare your IBPS RRB Office Assistant (CRP RRBs-XV) documents',
  examName: 'IBPS RRB Office Assistant (CRP RRBs-XV)',
  authorityName: 'IBPS',
  categoryPath: '/exams/category/banking',
  categoryLabel: 'Banking category',
  portalUrl: 'https://www.ibps.in/',
  officialSiteUrl: 'https://www.ibps.in/',
  officialSiteLabel: 'official IBPS website',
  sourceDescription: 'the official IBPS CRP RRBs-XV detailed notification',
  zipFileName: 'ibps-rrb-clerk-documents.zip',
  toolPreset: 'ibps-rrb-clerk-crp-rrbs-xv',
  checksNote: IBPS_CHECKS_NOTE,
  conditionPrompts: {
    'disability-certificate-udid-applies': 'Do you need to upload the disability certificate / UDID card?',
    'specified-disability-certificate-applies': IBPS_SPECIFIED_DISABILITY_PROMPT,
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('ibps-rrb-clerk'),
  formatFeedback: genericFormatFeedback,
};

const SBI_CHECKS_NOTE = 'Checks cover format, readability and size against the ranges printed in the official advertisement (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by SBI.';

const SBI_PO_ENTRY: ExamProfileEntry = {
  slug: 'sbi-po',
  profile: profileFromDraft(sbiPoDraft, 'sbi-po-2026-draft'),
  scopeLabel: 'SBI PO 2026 · Online application',
  pageHeading: 'Prepare your SBI PO 2026 documents',
  examName: 'SBI PO 2026',
  authorityName: 'SBI',
  categoryPath: '/exams/category/banking',
  categoryLabel: 'Banking category',
  portalUrl: 'https://sbi.bank.in/web/careers/current-openings',
  officialSiteUrl: 'https://sbi.bank.in/',
  officialSiteLabel: 'official SBI website',
  sourceDescription: 'the official SBI PO advertisement (CRPD/PO/2026-27/09)',
  zipFileName: 'sbi-po-documents.zip',
  toolPreset: 'sbi-po-2026',
  checksNote: SBI_CHECKS_NOTE,
  conditionPrompts: {},
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('sbi-po'),
  formatFeedback: genericFormatFeedback,
};

const SBI_CLERK_ENTRY: ExamProfileEntry = {
  slug: 'sbi-clerk',
  profile: profileFromDraft(sbiClerkDraft, 'sbi-clerk-2026-draft'),
  scopeLabel: 'SBI Clerk (Junior Associates) 2026 · Online application',
  pageHeading: 'Prepare your SBI Clerk 2026 documents',
  examName: 'SBI Clerk (Junior Associates) 2026',
  authorityName: 'SBI',
  categoryPath: '/exams/category/banking',
  categoryLabel: 'Banking category',
  portalUrl: 'https://sbi.bank.in/web/careers/current-openings',
  officialSiteUrl: 'https://sbi.bank.in/',
  officialSiteLabel: 'official SBI website',
  sourceDescription: 'the official SBI Junior Associates advertisement (CRPD/CR/2026-27/17)',
  zipFileName: 'sbi-clerk-documents.zip',
  toolPreset: 'sbi-clerk-2026',
  checksNote: SBI_CHECKS_NOTE,
  conditionPrompts: {},
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('sbi-clerk'),
  formatFeedback: genericFormatFeedback,
};

const RRB_ALP_ENTRY: ExamProfileEntry = {
  slug: 'rrb-alp',
  profile: profileFromDraft(rrbAlpDraft, 'rrb-alp-cen-01-2026-draft'),
  scopeLabel: 'RRB ALP · CEN 01/2026 · Online application',
  pageHeading: 'Prepare your RRB ALP (CEN 01/2026) documents',
  examName: 'RRB ALP (CEN 01/2026)',
  authorityName: 'RRB',
  categoryPath: '/exams/category/railways',
  categoryLabel: 'Railways category',
  portalUrl: 'https://www.rrbapply.gov.in/',
  officialSiteUrl: 'https://www.rrbcdg.gov.in/',
  officialSiteLabel: 'official RRB Chandigarh website',
  sourceDescription: 'the official RRB CEN No. 01/2026 detailed notification (Assistant Loco Pilot)',
  zipFileName: 'rrb-alp-documents.zip',
  toolPreset: 'rrb-alp-cen-01-2026',
  checksNote: 'Checks cover format, readability and size against the ranges printed in the official notification (1 kB = 1,000 bytes where a size range is enforced). A checked file is not a guarantee of acceptance by RRB.',
  conditionPrompts: {
    'sc-st-certificate-applies': 'Are you an SC/ST candidate requesting a free train travel pass?',
    'photo-mismatch-annexure-applies': 'Was your live photograph not matched on the RRB portal?',
  },
  notSureValue: NOT_SURE,
  portalProgressKey: portalProgressKeyFor('rrb-alp'),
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
  SSC_CHSL_ENTRY,
  SSC_SELECTION_POST_ENTRY,
  SSC_STENOGRAPHER_ENTRY,
  SSC_JE_ENTRY,
  SSC_JHT_ENTRY,
  SSC_CPO_ENTRY,
  UPSC_CDS_ENTRY,
  UPSC_NDA_ENTRY,
  IBPS_PO_ENTRY,
  IBPS_CLERK_ENTRY,
  IBPS_RRB_PO_ENTRY,
  IBPS_RRB_CLERK_ENTRY,
  SBI_PO_ENTRY,
  SBI_CLERK_ENTRY,
  RRB_ALP_ENTRY,
  DSSSB_ENTRY,
  APPSC_GROUP_1_ENTRY,
];

export function profileEntryForSlug(slug: string): ExamProfileEntry | undefined {
  return EXAM_PROFILE_ENTRIES.find((entry) => entry.slug === slug);
}
