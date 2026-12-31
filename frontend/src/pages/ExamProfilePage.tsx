import { useContext, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useCompactLayout } from '../components/useCompactLayout';
import { Link, UNSAFE_DataRouterContext, useBlocker, useNavigate } from 'react-router-dom';
import type { Answer, DocumentCheck, DocumentRule } from '../modelB/api';
import {
  parsePrintedKbBounds, printedFormat, printedSizeRange, sizeBoundaryWarning, sourcesForRule,
} from '../modelB/draftProfile';
import type { ExamProfileEntry } from '../modelB/profiles';
import {
  buildEligibleZip, confirmationKey, downloadMimeFor, evaluateChecklist, publicFileName, validateDocument,
  technicalUnverifiedAspects, rangeFor,
  type CheckOutcome, type MachineResults, type RuleResult,
} from '../modelB/policy';
import {
  draftStore, formatDraftDate, loadDraft, saveDraft, storageErrorMessage,
  type DraftFile, type DraftStore,
} from '../drafts/drafts';
import { downloadBlob } from '../processing/image';
import DocumentCorrection from '../components/DocumentCorrection';
import JeeApplicationReadiness from '../components/JeeApplicationReadiness';
import Class10Comparison from '../components/Class10Comparison';
import { FollowJee } from '../components/FollowJee';
import { THANK_YOU_CHECKLIST_KEY, type ThankYouChecklist } from './ThankYouPage';

/**
 * The combined one-page exam flow (owner feedback, 2026-12-06): clicking an
 * exam lands directly on ONE page that shows the requirements WITH the
 * preparation tools in place — no intermediate "view requirements" step.
 *
 * Layout (simplified 2026-12-07, owner feedback — the page should be easy
 * to scan, not "clumsy"):
 *   - Header: title, one line saying what the page does, and a live
 *     "X of Y checklist items ready" progress summary on the left, with the
 *     "Independent document tools" button at the top right (owner,
 *     2026-12-07 — it moved here from the category page).
 *   - "Prepare these documents" — one card per document showing the
 *     instructions before the action, the file requirements beside the
 *     picker, one status line, confirmations and per-file download.
 *     Sources and per-check results stay in a collapsed "Details"
 *     disclosure. Size-boundary warnings and "Needs changes" messages stay
 *     visible. Portal steps are grouped under "On the official portal".
 *   - Footer: source attribution and the official site link.
 *
 * The page is driven entirely by an ExamProfileEntry (modelB/profiles.ts):
 * any exam added to that registry gets this same page automatically.
 *
 * File sizes (owner decision, 2026-12-06 — Option B): the size ranges
 * printed in the official bulletin are enforced by the shared policy engine
 * (see modelB/draftProfile.ts). The one open caveat — the authority does
 * not define whether 1 kB is 1,000 or 1,024 bytes — is shown on a card as a
 * boundary warning when a file sits in the narrow band where the two
 * readings disagree.
 *
 * Download one ready file directly or multiple ready files as a ZIP.
 * Partial downloads are allowed. Files are
 * named "{exam-slug}-{document-key}.{ext}". After a Download All, saved
 * work can go to the thank-you page. Unsaved work stays on the checklist.
 * "Save Draft" keeps the current files in this browser
 * (IndexedDB, one draft per exam, 30-day expiry — see drafts/drafts.ts
 * and the My Drafts page); nothing is uploaded.
 */

type Files = Record<string, File>;
type Validations = Record<string, MachineResults>;
type Confirmations = Record<string, boolean>;
type Answers = Record<string, Answer>;

/** Parse the printed range (e.g. "10–200 kB") into the numbers the image tool form uses. */
function printedRangeNumbers(rule: DocumentRule): { minKb: number; maxKb: number } | null {
  // The shared draft parser accepts every printed pattern the research
  // produced ("10–200 kB", "20 KB – 50 KB", "20kb–50 kb", …). A max-only
  // limit has no minimum to pre-fill, so it yields no preset range.
  const bounds = parsePrintedKbBounds(printedSizeRange(rule));
  return bounds && bounds.min !== null ? { minKb: bounds.min, maxKb: bounds.max } : null;
}

const TOOL_FOR: Partial<Record<DocumentRule['preparationMethod'], { href: string; label: string }>> = {
  PHOTO: { href: '/tools/photo', label: 'Photo Resizer' },
  SIGNATURE: { href: '/tools/signature', label: 'Signature Resizer' },
  THUMB_IMPRESSION: { href: '/tools/thumb', label: 'Thumb Impression Resizer' },
  DECLARATION: { href: '/tools/declaration', label: 'Declaration Resizer' },
  EXTERNAL_FILE: { href: '/tools/pdf', label: 'PDF Tools' },
};

function toolHref(entry: ExamProfileEntry, rule: DocumentRule): { href: string; label: string } | null {
  const tool = TOOL_FOR[rule.preparationMethod];
  if (!tool) return null;
  if (rule.preparationMethod === 'PHOTO' || rule.preparationMethod === 'SIGNATURE'
    || rule.preparationMethod === 'THUMB_IMPRESSION' || rule.preparationMethod === 'DECLARATION') {
    const range = printedRangeNumbers(rule);
    if (range) {
      return {
        href: `${tool.href}?preset=${entry.toolPreset}&minKb=${range.minKb}&maxKb=${range.maxKb}`,
        label: tool.label,
      };
    }
  }
  return tool;
}

function statusText(rule: DocumentRule, row: RuleResult | undefined, validating = false, compact = false): string {
  if (row?.applicability === 'NOT_APPLICABLE' && rule.requiredness === 'REQUIRED') {
    return 'You selected a thumb impression instead.';
  }
  if (row?.applicability === 'NOT_APPLICABLE') return 'Doesn’t apply to you — nothing to prepare.';
  if (validating) return 'Checking your file…';
  // A ready document stays "Ready" even when preferred guidance differs:
  // preferred checks never block readiness or the ZIP, so the card must
  // agree with the progress count and the download button.
  if (row?.mandatoryReady) {
    if (row.technicalUnverified) return 'Ready — technical compliance not verified by this toolkit.';
    if (row.preferredConfirmationOutstanding) return compact
      ? 'Ready — preferred guidance needs confirmation. See the upload rules.'
      : 'Ready — preferred guidance needs confirmation. Open Details.';
    if (row.preferredWarning) return compact
      ? 'Ready — a preferred size differs. See the upload rules.'
      : 'Ready — a preferred size differs. Open Details to see the guidance.';
    return compact ? 'Ready to download' : 'Ready.';
  }
  if (row?.status === 'NEEDS_CHANGES') return compact
    ? 'Needs changes. This file is excluded from downloads.'
    : 'Needs changes. This file is excluded from downloads. Open Details for fixes.';
  if (row?.status === 'PASS' || row?.status === 'CONFIRMED') return 'Ready.';
  if (row?.status === 'AWAITING_CONFIRMATION') {
    return compact ? '' : 'Checks passed. Tick the confirmation below to finish.';
  }
  return 'We could not check this file. Compare it with the official instructions.';
}

/** Keep the published badge unless a selected alternative changes the active upload. */
export function requirednessLabel(rule: DocumentRule, applicability?: RuleResult['applicability']): string {
  if (rule.requiredness === 'REQUIRED' && applicability === 'NOT_APPLICABLE') return 'Not needed';
  if (rule.replaces && applicability === 'REQUIRED') return 'Required';
  return rule.requiredness === 'REQUIRED' ? 'Required'
    : rule.requiredness === 'CONDITIONAL' ? 'Conditional' : 'Optional';
}

/** A long first sentence can contain an exception. Never show just part of it. */
export function summarizeInstructions(text: string, limit = 180) {
  const clean = text.trim();
  if (clean.length <= limit) return { summary: clean, truncated: false };
  const first = clean.match(/^.{40,}?[.!?](?=\s+[A-Z])/u)?.[0];
  const complete = first && first.length <= limit && !/\d\.$/.test(first)
    && (first.match(/\(/g) ?? []).length === (first.match(/\)/g) ?? []).length;
  return { summary: complete ? first : 'Read the full requirements in Details.', truncated: true };
}

/** Short prompts never replace the complete sourced instructions. */
// Only shorten the known photo instruction. A different notice must retain its full wording.
function bankPhotoSummary(rule: DocumentRule) {
  if (rule.documentKey !== 'photo') return null;
  const first = rule.instructions?.split('\n')[0] ?? '';
  const summary = first.replace(/ ?\(?4\.5 (?:cm )?x 3\.5 cm\)?/, '').replace('white, background', 'white background');
  return first !== summary && summary.replace(/^Upload /, 'Use ') === 'Use a recent passport-style colour photograph against a light-coloured, preferably white background.'
    ? 'Use a recent passport-style colour photo against a light, preferably white background.' : null;
}

// Shorten visible headings only. Keep the original document labels for file actions.
function cardHeading(entry: ExamProfileEntry, rule: DocumentRule): string {
  const key = rule.documentKey;
  if (entry.slug.startsWith('ssc-') && key === 'thumb-impression') return 'Thumb impression';
  if (entry.slug === 'upsc-nda' && key === 'signature') return 'Signature sheet';
  if (entry.slug.startsWith('upsc-') && key === 'photo-id-details') return 'Photo ID details';
  if (entry.slug === 'dsssb' && key === 'photo-identity-proof') return 'Scanned photo identity proof';
  if (entry.slug === 'appsc-group-1' && key === 'disability-percentage-certificate') return 'Certificate of disability percentage';
  return rule.label;
}

function isCgl2026(entry: ExamProfileEntry) {
  return entry.slug === 'ssc-cgl' && entry.profile.scope.cycleKey === '2026';
}

function promptFor(entry: ExamProfileEntry, rule: DocumentRule): string {
  const text = rule.instructions ?? '';
  const key = rule.documentKey;
  if (entry.slug === 'jee-main') {
    if (key === 'class10-evidence') return 'Choose one legible PDF.';
    if (key === 'non-indian-passport') return 'This does not apply to NRIs using an Indian passport.';
    if (key === 'live-photo') return 'This is separate from the scanned photograph.';
  }
  if (entry.slug === 'appsc-group-1' && key === 'photo') return 'Upload your own photograph in JPG format.';
  if (entry.slug === 'upsc-cds' || entry.slug === 'upsc-nda') {
    if (key === 'signature') return 'Sign three times, one below the other, in black ink on plain white paper. Upload the clear, legible sheet with your Common Application Form (CAF).';
    if (key === 'photo') return 'Upload a clear photo with your Common Application Form (CAF).';
    if (key === 'live-photo') return 'Take a clear photo while completing the Common Application Form (CAF). This is separate from your uploaded photo.';
    if (key === 'photo-id-details') {
      const school = entry.slug === 'upsc-nda' ? 'School Photo ID, ' : '';
      return 'Enter details of one ID in your Universal Registration Number (URN) profile. Use Aadhaar, Voter Card (EPIC), PAN, passport, driving licence, '
        + school + 'or another state or central government photo ID. No copy is requested with the application. Carry the same ID to the exam or SSB.';
    }
  }
  if (entry.slug === 'dsssb' && key === 'photo') {
    return 'Use a recent, clear colour photo on a plain white or off-white background. Face forward with your full face visible and eyes open.';
  }
  if (entry.slug === 'rrb-alp') {
    if (key === 'signature') return 'Sign in joined handwriting with black ink on white paper. Show your entire signature clearly. Check the scan and placement rules in Details.';
    if (key === 'live-photo') return 'Use a webcam or your phone’s front camera at eye level while filling in the application.';
    if (key === 'sc-st-certificate') return 'If applicable, upload a clear, legible PDF scan under 400 KB.';
    if (key === 'photo-mismatch-annexure') return 'If applicable, confirm the declarations and download Annexure IX from the application. Have a Class-I Gazetted Officer sign it before uploading. Follow the steps in Details.';
  }
  if (entry.slug.startsWith('ssc-')) {
    if (isCgl2026(entry) && key === 'live-photo') return text.split('\n')[0];
    if (key === 'live-photo') return 'Use a webcam or mobile device in the application module. Photographing an existing photo will lead to rejection.';
    if (key === 'signature') {
      // Notices use both "4.0 cm x 2.0 cm" and "4.0 x 2.0 cm".
      const hasSix = /\b6(?:\.0)?\s*(?:cm\b|[x×]\s*2\b)/i.test(text);
      const dimensions = hasSix && /\b4(?:\.0)?\s*(?:cm\b|[x×]\s*2\b)/i.test(text)
        ? 'The notice gives both 4 × 2 cm and 6 × 2 cm. Follow the SSC portal instructions.'
        : hasSix ? 'Use a signature about 6 × 2 cm.' : 'Check the dimensions in Details.';
      if (isCgl2026(entry)) {
        const exception = text.split('\n').find(line => line.includes('Aadhaar Based Authentication'));
        return dimensions + ' ' + (exception ?? text);
      }
      return dimensions + ' Blurred or miniature signatures will be rejected.';
    }
    if (key === 'thumb-impression') return text.split('\n')[0];
    if (key === 'disability-certificate') {
      if (entry.slug === 'ssc-je') return 'PwBD and PwD candidates claiming reservation, a scribe or both must upload the applicable certificate when applying. For a scribe, technology or assistive devices, also check the certificate requirements in paragraphs 9.1–9.3.';
      return text.split('\n')[0];
    }
  }
  if (entry.slug.startsWith('ibps-') || entry.slug.startsWith('sbi-')) {
    const photo = bankPhotoSummary(rule);
    if (photo) return photo;
    if (key === 'live-photo') return entry.slug === 'ibps-clerk'
      ? 'Capture a separate live photo on the IBPS portal using a webcam or phone.'
      : 'Use a webcam or phone. This photo is separate from your scanned photograph.';
    if (key === 'class10-certificate' && entry.slug.startsWith('ibps-rrb-')) return 'Upload a clear, readable A4 PDF. IBPS states no minimum file size.';
    if (key === 'class10-certificate' && entry.slug === 'ibps-clerk') return 'Upload a clear, readable A4 PDF. No page-count rule is printed.';
    if (entry.slug === 'ibps-clerk' && key === 'thumb-impression') {
      return text.split('\n').filter(line => !line.startsWith('Use JPG or JPEG')).join(' ');
    }
    if (key === 'handwritten-declaration') {
      const firstLine = text.split('\n')[0];
      const exception = text.match(/In the case of candidates who cannot write, .+$/)?.[0];
      return [firstLine, exception, 'See Details for the exact declaration text.'].filter(Boolean).join(' ');
    }
    if (key === 'clause-k-ix-certificate') return 'For applicants under Section 2(s) but outside Section 2(r) with less than 40% disability who have difficulty writing and need a scribe. Check Clause K(ix) and Appendix I in Details.';
    if (entry.slug.startsWith('ibps-rrb-')) {
      if (key === 'specified-disability-certificate') return 'For applicants under Section 2(s) who have difficulty writing and need a scribe. Check Clause J(x) and Appendix I in Details.';
      if (key === 'disability-certificate-udid' || key === 'benchmark-disability-certificate') return 'For applicants with benchmark disabilities. See Clause J(ix) in Details for the certificate or UDID card requirements.';
    }
  }
  // Keep complete conditions and alternatives. Never cut at a character count.
  if (rule.condition) return text;
  return summarizeInstructions(text).summary;
}

function confirmationText(entry: ExamProfileEntry, rule: DocumentRule, check: DocumentCheck) {
  const text = typeof check.value === 'string' ? check.value : check.sourceValueText ?? '';
  if (!text.startsWith('Confirm ')) return text;
  if (entry.slug === 'upsc-cds' || entry.slug === 'upsc-nda') {
    if (rule.documentKey === 'signature') return 'I confirm my signature sheet meets the instructions above and I checked the UPSC portal.';
    if (rule.documentKey === 'photo') return 'I confirm my photo is clear and I checked the UPSC portal instructions.';
  }
  if (entry.slug === 'dsssb' && rule.documentKey === 'photo') {
    return 'I confirm my photo meets the requirements above and I checked the official instructions.';
  }
  if (entry.slug === 'ibps-clerk' && rule.documentKey === 'thumb-impression') {
    return 'I confirm my impression is clear, unsmudged and follows the instructions above.';
  }
  if (rule.documentKey === 'handwritten-declaration') return 'I confirm my declaration follows the instructions above and uses the exact text in Details.';
  const [condition, reminder] = text.slice(8).split(' Also confirm you have checked the official instructions for this document');
  const sentence = condition.replace(/\byour\b/g, 'my').replace(/\byou\b/g, 'I');
  return 'I confirm ' + sentence + (reminder === undefined ? '' : ' I checked the official instructions.');
}

// These standalone source lines move next to the picker once the question is answered.
function missingLimitLine(entry: ExamProfileEntry, rule: DocumentRule) {
  if (!entry.slug.startsWith('ssc-') && entry.slug !== 'rrb-alp') return undefined;
  return rule.instructions?.split('\n').find(line =>
    /^The (?:notice does not (?:state|specify|print)|reviewed CEN text states no) .*?format or (?:file[- ])?size/i.test(line));
}

function InstructionDetails({ rule, prompt, displayedLimit }: {
  rule: DocumentRule; prompt: string; displayedLimit?: string;
}) {
  const text = rule.instructions;
  if (!text) return null;
  function remainingLines(value: string) {
    const lines = value.split('\n').filter(line => line && !prompt.includes(line) && line !== displayedLimit);
    if (!lines.length) return null;
    if (prompt && prompt === bankPhotoSummary(rule)) lines[0] = 'Use a 4.5 × 3.5 cm photo.';
    return <ul className="list-disc space-y-2 pl-5">{lines.map((line, index) => <li key={index}>{line}</li>)}</ul>;
  }
  if (rule.documentKey !== 'handwritten-declaration') return remainingLines(text);
  // Split only outside the prescribed wording. Never rewrite or normalize it.
  const parts = text.split(/\s(?=The prescribed text is: |The exact text for the hand written declaration is: )/);
  if (parts.length !== 2) return <p>{text}</p>;
  const [wording, ...exceptions] = parts[1].split(/ (?=Candidates who cannot write|If it is written by anybody else|In the case of candidates who cannot write)/);
  return <>
    {remainingLines(parts[0])}
    <p className="font-semibold">Declaration text</p>
    <p>Check the wording and blanks in the official notice before copying.</p>
    <blockquote className="border-l-2 border-line pl-3">{wording.replace(/^(?:The prescribed text is: |The exact text for the hand written declaration is: )/, '')}</blockquote>
    {remainingLines(exceptions.join('\n'))}
  </>;
}

function displayUnits(value: string) {
  return value.replace(/(\d)\s*kb\b/gi, '$1 KB');
}

export function specLine(rule: DocumentRule): string {
  const format = printedFormat(rule);
  const size = printedSizeRange(rule);
  if (bankPhotoSummary(rule) && /^jpg\s*(?:\/|or)\s*jpeg$/i.test(format ?? '')) {
    const bounds = parsePrintedKbBounds(size);
    if (bounds?.min === 20 && bounds.max === 50) return 'JPG/JPEG · 20 KB – 50 KB';
  }
  const parts = [format, size].filter((value): value is string => !!value && !/not stated|not specified/i.test(value));
  return parts.map(displayUnits).join(' · ');
}

// Keep published qualifiers (including exclusive limits) instead of deriving
// display values from the validator's byte thresholds.
function MobileLimits({ rule }: { rule: DocumentRule }) {
  const fields = [
    ['Format', printedFormat(rule)],
    ['File size', printedSizeRange(rule)],
  ] as const;
  return <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
    {fields.map(([label, value]) => value && !/not stated|not specified/i.test(value) && (
      <div key={label}>
        <dt className="text-secondary">{label}</dt>
        <dd className="font-semibold">{displayUnits(value)}</dd>
      </div>
    ))}
  </dl>;
}

function mobileRulesLabel(rule: DocumentRule) {
  if (rule.documentKey === 'live-photo') return 'Live photo rules';
  if (rule.documentKey === 'photo-id-details') return 'Photo ID rules';
  if (rule.documentKey === 'category-details') return 'Category rules';
  const name = downloadNames[rule.documentKey] ?? rule.label;
  return name.charAt(0).toUpperCase() + name.slice(1) + ' upload rules';
}

// Keep alternatives and the declaration text inline. Only the separate
// preferred pixel guidance for these documents belongs in the disclosure.
function preferredDimensions(rule: DocumentRule) {
  if (rule.documentKey !== 'thumb-impression' && rule.documentKey !== 'handwritten-declaration') return undefined;
  return rule.instructions?.split('\n').find(line => /preferred/i.test(line) && /pixels/i.test(line));
}

// These are reading cues, never validation rules. Keep the notice's
// lines intact when there is no reviewed short form for a document.
function mobileGuidance(entry: ExamProfileEntry, rule: DocumentRule): string[] {
  const key = rule.documentKey;
  const lines = rule.instructions?.split('\n').filter(Boolean) ?? [];
  const prompt = promptFor(entry, rule);
  if (key === 'signature' && entry.slug.startsWith('ssc-')) {
    return lines.flatMap(line => line.match(/Annexure-[IV]+(?: Part-II)? says JPEG\/JPG\./g) ?? []);
  }
  if (entry.slug === 'rrb-alp' && key === 'signature') return ['Minimum 140 × 60 px · Minimum 100 DPI'];
  if (key === 'class10-certificate' && entry.slug.startsWith('ibps-'))
    return [entry.slug === 'ibps-clerk' ? prompt : 'Clear, readable A4 PDF. No minimum size stated.'];
  if (key === 'photo' && entry.slug === 'dsssb')
    return ['Blurred or illegible photos are rejected.'];
  if (key === 'signature' && entry.slug === 'dsssb')
    return ['Signatures must be clear. Blurred or illegible signatures lead to rejection.'];
  if (key === 'photo' && entry.slug === 'appsc-group-1')
    return ['Your own photo · Keep for possible verification.', 'Keep your appearance unchanged until recruitment ends.'];
  if (key === 'photo' || key === 'signature') return [];
  if (entry.slug === 'jee-main' && key === 'non-indian-passport') return [prompt];
  if (entry.slug === 'jee-main' && key === 'writing-limitation')
    return ['Follow NTA’s accommodation instructions. Disability alone does not determine eligibility.'];
  if (entry.slug === 'rrb-alp' && key === 'sc-st-certificate') return [prompt];
  if (key === 'photo-identity-proof' && entry.slug === 'dsssb')
    return [lines[lines.length - 1], ...lines.slice(0, -1)];
  if (key === 'thumb-impression') return lines.filter(line => line !== preferredDimensions(rule));
  if (rule.condition) return lines;
  return [prompt];
}

function MobileInstructions({ entry, rule }: { entry: ExamProfileEntry; rule: DocumentRule }) {
  if (rule.documentKey === 'handwritten-declaration') {
    return <div className="space-y-2 text-sm"><InstructionDetails rule={rule} prompt="" displayedLimit={preferredDimensions(rule)} /></div>;
  }
  const lines = mobileGuidance(entry, rule);
  if (!lines.length) return null;
  return <div className="space-y-1 text-sm">
    {lines.map((line, index) => (
      <p key={index}>{line}</p>
    ))}
  </div>;
}

function checkRowLabel(check: DocumentCheck): string {
  if (check.field === 'FORMAT') return `File type — ${check.sourceValueText ?? 'as published'}`;
  if (check.field === 'FILE_BYTES') return 'File size';
  if (check.field === 'WIDTH_PX') return `Width — ${check.sourceValueText ?? 'as published'}`;
  if (check.field === 'HEIGHT_PX') return `Height — ${check.sourceValueText ?? 'as published'}`;
  if (check.kind === 'APPLICANT_CONFIRMATION') {
    return 'Your confirmation';
  }
  return check.field;
}

const OUTCOME_TEXT: Record<CheckOutcome, string> = {
  PASS: 'Pass',
  NEEDS_CHANGES: 'Needs changes',
  CHECK_OFFICIAL_INSTRUCTIONS: 'Could not check — see the official instructions',
  CONFIRMED: 'Confirmed',
  AWAITING_CONFIRMATION: 'Waiting for your confirmation',
};

// PROJECT_STATUS.md, Final Phase 1 verification. Never assign this review to new profiles.
const reviewedProfiles = new Set([
  'jee-main', 'ssc-cgl', 'ssc-chsl', 'ssc-selection-post', 'ssc-stenographer', 'ssc-je', 'ssc-jht',
  'ssc-cpo', 'upsc-cds', 'upsc-nda', 'ibps-po', 'ibps-clerk', 'ibps-rrb-po', 'ibps-rrb-clerk',
  'sbi-po', 'sbi-clerk', 'rrb-alp', 'dsssb', 'appsc-group-1',
]);

function SourceLine({ entry, rule }: { entry: ExamProfileEntry; rule: DocumentRule }) {
  const sources = sourcesForRule(entry.profile, rule);
  if (!sources.length) return <p>Source unverified. Check this requirement with the exam authority.</p>;
  const scope = entry.slug === 'jee-main' ? 'JEE Main 2027 · Session 1'
    : entry.slug.startsWith('ibps-') ? entry.examName + ' · 2026 notice' : entry.examName;
  return (
    <div className="space-y-1 text-sm text-secondary">
      <p className="font-semibold">{scope}</p>
      <p>{isCgl2026(entry) && ['signature', 'live-photo'].includes(rule.documentKey)
        ? <>Guidance reviewed <time dateTime="2026-12-26">26 December 2026</time> for the closed application window.</>
        : reviewedProfiles.has(entry.slug)
        ? <>Checklist reviewed <time dateTime="2026-12-10">10 December 2026</time>. Later amendments are unverified.</>
        : 'Review date unavailable. Verify the requirements before applying.'}</p>
      <p>Official source for this document’s requirements</p>
      {sources.map(source => (
        <div key={source.key}>
          <a className="inline-flex min-h-[44px] items-center py-2 text-primary underline" href={source.url} target="_blank" rel="noopener noreferrer">
            {source.title} — {source.locator}
          </a>
          <p>{source.editionOrCorrigendum}{source.publicationDate && ' · Published ' + source.publicationDate}</p>
        </div>
      ))}
      <Link className="inline-block py-3 text-primary underline" to="/contact">Report a different requirement</Link>
    </div>
  );
}

function failedCheckFix(check: DocumentCheck, file: File) {
  switch (check.field) {
    case 'FORMAT': return 'Export in the required format. Changing the filename alone will not convert the file.';
    case 'FILE_BYTES': {
      const bounds = rangeFor(check);
      if (bounds && BigInt(file.size) < bounds.low) return 'Use a higher-quality original or reduce compression to meet the minimum size.';
      return 'Try a smaller, legible scan or compress the file, then check the size again.';
    }
    case 'WIDTH_PX': return 'Resize the width to the listed value and recheck the height.';
    case 'HEIGHT_PX': return 'Resize the height to the listed value and recheck the width.';
    default: return 'Compare this check with the official instructions and replace the file.';
  }
}

/** Collapsed secondary detail: tool note, check results, sources. */
function CardDetails({
  entry, rule, row, file, displayedLimit, inlineInstructions = false, compact = false,
}: {
  entry: ExamProfileEntry;
  rule: DocumentRule;
  row: RuleResult | undefined;
  file: File | undefined;
  inlineInstructions?: boolean;
  compact?: boolean;
  displayedLimit?: string;
}) {
  const outcomeFor = (checkKey: string) => row?.checks.find((check) => check.checkKey === checkKey)?.outcome;
  const applicable = row?.applicability !== 'NOT_APPLICABLE';
  const scanRules = compact && (rule.documentKey === 'photo' || rule.documentKey === 'signature');
  const dimensions = compact && inlineInstructions && preferredDimensions(rule);
  return (
    <details className="min-w-0 break-words text-sm">
      {compact
        ? <summary className="cursor-pointer py-3 font-semibold text-primary">{mobileRulesLabel(rule)}</summary>
        : <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-primary">Details</summary>}
      <div className="space-y-2 pt-2">
        {dimensions && <p>{dimensions}</p>}
        {scanRules ? <InstructionDetails rule={rule} prompt="" />
          : entry.authorityName === 'UPSC' && (rule.documentKey === 'signature' || rule.documentKey === 'photo')
          ? <p>{rule.documentKey === 'signature'
            ? 'See Instructions and FAQs on the UPSC portal for signature uploads.'
            : 'See the document upload instructions on the UPSC portal home page.'}</p>
          : !inlineInstructions && (rule.requiredness === 'CONDITIONAL' || rule.instructions !== promptFor(entry, rule)) &&
            <InstructionDetails rule={rule} prompt={applicable ? promptFor(entry, rule) : ''} displayedLimit={displayedLimit} />}
        {entry.slug === 'rrb-alp' && rule.documentKey === 'signature' && (
          <blockquote className="border-l-2 border-line pl-3">
            Para 13.5 requires “Candidate Signature in JPG/JPEG format as per specifications given in the para 13.5.1 of this CEN.”
          </blockquote>
        )}
        {file && (
          <ul className="space-y-1">
            {rule.checks.map((check) => {
              const outcome = outcomeFor(check.checkKey);
              return (
                <li key={check.checkKey}>
                  {checkRowLabel(check)}:{' '}
                  <span className="font-semibold">
                    {check.kind === 'UNRESOLVED'
                      ? 'Not verified by this toolkit'
                      : outcome ? OUTCOME_TEXT[outcome] : 'Not checked yet'}
                  </span>
                  {!compact && outcome === 'NEEDS_CHANGES' && <p>{failedCheckFix(check, file)}</p>}
                </li>
              );
            })}
          </ul>
        )}
        <SourceLine entry={entry} rule={rule} />
      </div>
    </details>
  );
}

/**
 * The Download All flow (thank-you page, owner 2026-12-08): the ZIP is
 * built first and handed to the browser second; only then does the
 * success handler run. If the build fails, onFailure
 * runs instead and the applicant stays on the exam page with the
 * fallback note — a failed download never shows the thank-you page.
 * Dependencies are injected so the behaviour is testable without a
 * browser (same pattern as downloadReadyZip in modelB/policy.ts).
 */
export async function downloadAllZip(deps: {
  buildZip: () => Promise<Blob>;
  save: (blob: Blob, name: string) => void;
  fileName: string;
  onSuccess: () => void;
  onFailure: () => void;
}): Promise<boolean> {
  try {
    const zip = await deps.buildZip();
    deps.save(zip, deps.fileName);
    deps.onSuccess();
    return true;
  } catch {
    deps.onFailure();
    return false;
  }
}

const downloadNames: Record<string, string> = {
  photo: 'photo', signature: 'signature', 'thumb-impression': 'thumb impression',
  'handwritten-declaration': 'declaration', 'photo-identity-proof': 'photo ID',
  'class10-evidence': 'Class 10 file', 'class10-certificate': 'Class 10 certificate',
  'non-indian-passport': 'passport', 'sc-st-certificate': 'SC/ST certificate',
  'photo-mismatch-annexure': 'Annexure IX', 'disability-percentage-certificate': 'disability certificate',
  'category-certificate': 'category certificate', 'pwd-certificate': 'PwD certificate',
  'bpl-certificate': 'BPL certificate', 'clause-k-ix-certificate': 'Clause K(ix) certificate',
  'specified-disability-certificate': 'writing difficulty certificate', 'disability-certificate-udid': 'disability proof',
  'benchmark-disability-certificate': 'benchmark disability certificate',
  'disability-or-udid': 'disability proof', 'writing-limitation': 'writing limitation certificate',
  'disability-certificate': 'disability certificate',
};

export function downloadButtonLabel(count: number, allRequiredReady: boolean, mime?: string, compact = false): string {
  if (!count) return compact ? 'Download files' : 'Download ready documents';
  if (count === 1) {
    const format = mime === 'image/jpeg' ? 'JPG' : mime === 'image/png' ? 'PNG' : mime === 'application/pdf' ? 'PDF' : 'direct';
    if (compact) return format === 'direct' ? 'Download file' : 'Download ' + format;
    return 'Download 1 ready document (' + format + ')';
  }
  if (compact) return 'Download ZIP (' + (allRequiredReady ? 'all ' : '') + count + ')';
  return allRequiredReady
    ? 'Download all ' + count + ' documents (ZIP)'
    : 'Download ' + count + ' ready documents (ZIP)';
}

/** File-picker filter from the verified FORMAT check only; unspecified
 *  formats stay unfiltered rather than inventing a restriction. */
function acceptFor(rule: DocumentRule): string | undefined {
  const format = rule.checks.find((check) => check.field === 'FORMAT' && check.kind === 'MACHINE');
  if (!format || !Array.isArray(format.value)) return undefined;
  const mimes = format.value.filter((value): value is string => typeof value === 'string' && value.includes('/'));
  return mimes.length ? mimes.join(',') : undefined;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1000 * 1000) return `${(bytes / 1000).toFixed(1)} KB`;
  return `${(bytes / (1000 * 1000)).toFixed(2)} MB`;
}

/**
 * Data-router navigation blocker. Rendered only inside a data router,
 * so useBlocker is called unconditionally here (Rules of Hooks).
 */
function NavigationBlocker({ dirty }: { dirty: boolean }) {
  const blocker = useBlocker(dirty);
  const stayRef = useRef<HTMLButtonElement>(null);
  const leaveRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const wasBlockedRef = useRef(false);
  useEffect(() => {
    if (blocker.state === 'blocked') {
      // Remember where focus was so closing the dialog (Stay/Escape)
      // returns the keyboard user to the control they came from.
      const active = document.activeElement;
      previouslyFocusedRef.current = active instanceof HTMLElement
        && active !== stayRef.current && active !== leaveRef.current ? active : null;
      wasBlockedRef.current = true;
      stayRef.current?.focus();
    } else if (wasBlockedRef.current) {
      wasBlockedRef.current = false;
      const target = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      // After Leave the page unmounts and the old control is gone;
      // only restore focus when it is still on the page.
      if (target?.isConnected) target.focus();
    }
  }, [blocker.state]);
  // Trap keys at document level while blocked, so Tab cannot escape
  // even if focus was moved outside the dialog (e.g. backdrop click).
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        // Escape means Stay: never discard work by accident.
        event.preventDefault();
        blocker.reset();
      } else if (event.key === 'Tab') {
        // Focus trap: Tab/Shift+Tab cycle Stay <-> Leave only.
        event.preventDefault();
        const next = document.activeElement === stayRef.current ? leaveRef.current : stayRef.current;
        next?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [blocker]);
  if (blocker.state !== 'blocked') return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="unsaved-changes-title"
        aria-describedby="unsaved-changes-description"
        className="w-full max-w-sm rounded-card bg-surface p-5 shadow-lg"
      >
        <p id="unsaved-changes-title" className="font-semibold text-ink">
          You have unsaved changes.
        </p>
        <p id="unsaved-changes-description" className="mt-1 text-sm text-secondary">
          Leave without saving your draft?
        </p>
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            ref={stayRef}
            className="btn-secondary"
            onClick={() => blocker.reset()}
          >
            Stay
          </button>
          <button
            type="button"
            ref={leaveRef}
            className="btn-primary"
            onClick={() => blocker.proceed()}
          >
            Leave
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * LIVE-003, one shared rule on every exam page: a confirmation box is
 * enabled only once the chosen file has passed its mandatory machine
 * checks (readable file, no mandatory failure). Before a file is
 * chosen, while checks run, and for a file that needs changes, the box
 * stays disabled — the same on JEE as on every other exam. Preferred
 * guidance never gates the box. A box already ticked (e.g. restored
 * from a draft) can always be unticked.
 */
export function confirmationEnabled(
  rule: DocumentRule,
  row: RuleResult | undefined,
  file: File | undefined,
  validation: MachineResults | undefined,
  alreadyTicked: boolean,
): boolean {
  if (alreadyTicked) return true;
  if (!file || !row || validation?.file !== file || validation.integrity !== 'PASS') return false;
  return rule.checks.every((check, index) => check.kind !== 'MACHINE'
    || check.enforcement !== 'MANDATORY'
    || row.checks[index]?.outcome === 'PASS');
}

export default function ExamProfilePage(props: { entry?: ExamProfileEntry; slug?: string; store?: DraftStore }) {
  const [loaded, setLoaded] = useState<ExamProfileEntry | null>(props.entry ?? null);
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => {
    if (props.entry || !props.slug) return;
    let cancelled = false;
    import('../modelB/profiles')
      .then((m) => {
        if (cancelled) return;
        const found = m.profileEntryForSlug(props.slug!);
        if (found) setLoaded(found);
        else setLoadFailed(true);
      })
      .catch(() => { if (!cancelled) setLoadFailed(true); });
    return () => { cancelled = true; };
  }, [props.entry, props.slug]);
  if (!loaded) {
    return (
      <section className="space-y-4">
        <p role="status">{loadFailed ? 'This exam page could not be found or loaded. Check the link, or refresh to try again.' : 'Loading exam requirements…'}</p>
      </section>
    );
  }
  return <ExamProfilePageInner entry={loaded} store={props.store} />;
}

// The site footer follows the checklist. Reserve the bar's real height at the
// end of the document, including wrapped status messages and the safe area.
function useMobileActions(compact: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const bar = ref.current;
    if (!compact || !bar) return;
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let frame = 0;
    const revealFocus = () => {
      const target = document.activeElement;
      if (!(target instanceof HTMLElement) || !target.matches('input, select, button, a, summary') || bar.contains(target)) return;
      const control = target.matches('.file-picker-input') ? target.nextElementSibling : target;
      if (!control?.getClientRects().length) return;
      const bounds = control.getBoundingClientRect();
      const top = Math.max(viewport?.offsetTop ?? 0, document.querySelector('header')?.getBoundingClientRect().bottom ?? 0) + 6;
      const bottom = bar.getBoundingClientRect().top - 6;
      if (bounds.bottom > bottom) window.scrollBy(0, bounds.bottom - bottom);
      else if (bounds.top < top) window.scrollBy(0, bounds.top - top);
    };
    function focusChanged() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(revealFocus);
    }
    let previousReserve = 0;
    const measure = () => {
      const reserve = Math.ceil(bar.getBoundingClientRect().height) + 8;
      if (reserve === previousReserve) return;
      if (reserve > previousReserve && previousReserve) focusChanged();
      previousReserve = reserve;
      root.style.setProperty('--exam-reserve', reserve + 'px');
    };
    const position = () => {
      if (viewport) {
        bar.style.left = viewport.offsetLeft + 'px';
        bar.style.width = viewport.width + 'px';
        bar.style.bottom = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + 'px';
        bar.style.maxHeight = Math.max(88, viewport.height * 0.45) + 'px';
      }
      if (!observer) measure();
    };
    root.classList.add('exam-bar-visible');
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    position();
    observer?.observe(bar);
    window.addEventListener('resize', position);
    viewport?.addEventListener('resize', position);
    viewport?.addEventListener('scroll', position);
    document.addEventListener('focusin', focusChanged);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', position);
      viewport?.removeEventListener('resize', position);
      viewport?.removeEventListener('scroll', position);
      document.removeEventListener('focusin', focusChanged);
      cancelAnimationFrame(frame);
      root.style.removeProperty('--exam-reserve');
      root.classList.remove('exam-bar-visible');
      bar.style.removeProperty('left');
      bar.style.removeProperty('width');
      bar.style.removeProperty('bottom');
      bar.style.removeProperty('max-height');
    };
  }, [compact]);
  return ref;
}

function ExamProfilePageInner({ entry, store = draftStore() }: { entry: ExamProfileEntry; store?: DraftStore }) {
  const compact = useCompactLayout();
  const actionsRef = useMobileActions(compact);
  const toolsLink = <Link className="btn-primary" to="/tools">More document tools</Link>;
  const downloadHelp = <p className="text-sm text-secondary">Files are checked automatically. Use each ready document's Download button to save it individually. The bottom bar downloads one ready file directly or two or more together as a ZIP.</p>;

  const navigate = useNavigate();
  const profile = entry.profile;
  const [answers, setAnswers] = useState<Answers>({});
  const [files, setFiles] = useState<Files>({});
  // Latest chosen files, for async validation completion: the `files`
  // state captured when validation starts does not yet contain the file
  // just chosen, so checking it there discarded every first validation.
  const filesRef = useRef<Files>({});
  // Documents/confirmations the applicant has touched since mount.
  // Draft restoration must never overwrite these: they are newer than
  // the saved draft. Explicit tracking, not inferred from state shape.
  const touchedRef = useRef<Set<string>>(new Set());
  // User-change revision: bumped by every file/confirmation/answer
  // handler. A save captures it at start; on success the page is clean
  // only if the revision is unchanged — edits during the save keep it
  // dirty, because they are not in the saved snapshot.
  const revisionRef = useRef(0);
  const [validations, setValidations] = useState<Validations>({});
  const [confirmations, setConfirmations] = useState<Confirmations>({});
  // Per-card validating state: a chosen file whose checks are still
  // running must read as "Checking…", never as a failed check.
  const [validating, setValidating] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState('');
  const [downloadNote, setDownloadNote] = useState('');
  // Drafts (owner, 2026-12-08): "dirty" means the files/confirmations on
  // the page differ from the last save (or restore) of this exam's draft.
  const [dirty, setDirty] = useState(false);
  const [draftNote, setDraftNote] = useState('');
  const [saving, setSaving] = useState(false);
  // Navigation guard (Phase 3 Prompt 7): the data router's blocker
  // covers Back, Forward, link and programmatic navigation. Outside a
  // data router (unit tests) the anchor interception below is the
  // fallback. Context presence is stable for the page's lifetime.
  const inDataRouter = useContext(UNSAFE_DataRouterContext) !== null;
  const savingRef = useRef(false);

  const readiness = evaluateChecklist(profile.rules, answers, files, validations, confirmations);
  const rowFor = (key: string) => readiness.rows.find((row) => row.documentKey === key);

  const uploads = profile.rules.filter((rule) => rule.fulfillment !== 'OFFICIAL_PORTAL');
  const portalSteps = profile.rules.filter((rule) => rule.fulfillment === 'OFFICIAL_PORTAL');

  // Each applicability question is asked once, on the first card it affects.
  const questionOwner = new Map<string, string>();
  for (const rule of profile.rules) {
    const key = rule.condition?.questionKey;
    if (key && !questionOwner.has(key)) questionOwner.set(key, rule.documentKey);
  }
  const ownsQuestion = (rule: DocumentRule) =>
    !!rule.condition && questionOwner.get(rule.condition.questionKey) === rule.documentKey;

  // Live progress: a checklist item counts as ready when its file is in the
  // ready set, or — for portal steps — when the applicant has marked it done.
  const eligibleKeys = new Set(readiness.eligibleFiles.map((file) => file.documentKey));
  const countedRows = readiness.rows.filter((row) => row.applicability !== 'NOT_APPLICABLE');
  const readyCount = countedRows.filter((row) => {
    const rule = profile.rules.find((candidate) => candidate.documentKey === row.documentKey);
    if (rule?.fulfillment === 'OFFICIAL_PORTAL') return !!confirmations[entry.portalProgressKey(row.documentKey)];
    return eligibleKeys.has(row.documentKey);
  }).length;
  const totalCount = countedRows.length;

  // Required upload documents only: portal steps are done on the
  // authority's site, are never ZIP items and never counted here.
  const requiredUploadRows = readiness.rows.filter((row) => {
    const rule = profile.rules.find((candidate) => candidate.documentKey === row.documentKey);
    return row.applicability === 'REQUIRED' && rule?.fulfillment !== 'OFFICIAL_PORTAL';
  });
  const allRequiredReady = requiredUploadRows.length > 0
    && requiredUploadRows.every((row) => eligibleKeys.has(row.documentKey));
  const fileCount = readiness.eligibleFiles.length;
  const downloadLabel = downloadButtonLabel(fileCount, allRequiredReady, readiness.eligibleFiles[0]?.mime, compact);
  const downloadScope = fileCount === 0 ? 'no documents ready'
    : fileCount === 1 ? '1 ready document'
    : allRequiredReady ? 'all required documents ready' : 'ready documents only';

  // Restore this exam's draft, if one is saved on this device. Restored
  // files go through the normal validation path below — a draft never
  // fakes a Ready state. Expired drafts are deleted by loadDraft.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const draft = await loadDraft(store, entry.slug, Date.now());
        if (cancelled || !draft) return;
        const restoredFiles: Files = {};
        for (const [key, stored] of Object.entries(draft.files)) {
          restoredFiles[key] = new File([stored.blob], stored.name, { type: stored.blob.type });
        }
        if (Object.keys(restoredFiles).length === 0 && Object.keys(draft.confirmations).length === 0
          && Object.keys(draft.answers ?? {}).length === 0) return;
        // Merge, never overwrite: a file the applicant chose while the
        // draft was loading is newer than the restore and wins; only
        // untouched documents are restored. Confirmations merge the
        // same way, and dirty stays set if the applicant already acted.
        const mergedFiles: Files = { ...filesRef.current };
        for (const [key, file] of Object.entries(restoredFiles)) {
          if (!touchedRef.current.has(key)) mergedFiles[key] = file;
        }
        filesRef.current = mergedFiles;
        setFiles(mergedFiles);
        setConfirmations((current) => {
          const next = { ...current };
          for (const [key, value] of Object.entries(draft.confirmations)) {
            if (!touchedRef.current.has(key)) next[key] = value;
          }
          return next;
        });
        if (draft.answers) {
          setAnswers((current) => {
            const next = { ...current };
            for (const [key, value] of Object.entries(draft.answers!)) {
              if (!touchedRef.current.has(`answer:${key}`)) next[key] = value;
            }
            return next;
          });
        }
        if (touchedRef.current.size === 0) setDirty(false);
        setDraftNote(`Draft restored — saved ${formatDraftDate(draft.savedAt)}.`);
        const results: Validations = {};
        for (const rule of profile.rules) {
          const file = mergedFiles[rule.documentKey] === restoredFiles[rule.documentKey]
            ? restoredFiles[rule.documentKey] : undefined;
          if (file && rule.fulfillment !== 'OFFICIAL_PORTAL') {
            results[rule.documentKey] = await validateDocument(rule, file);
          }
        }
        if (!cancelled) {
          // Merge, never overwrite: a file the applicant chose while the
          // draft was restoring keeps its own validation.
          setValidations((current) => {
            const next = { ...current };
            for (const [key, result] of Object.entries(results)) {
              if (filesRef.current[key] === restoredFiles[key]) next[key] = result;
            }
            return next;
          });
        }
      } catch {
        // Drafts are best-effort: the page works the same without one.
      }
    })();
    return () => {
      cancelled = true;
    };
    // Runs once per exam page; entry/profile are stable for the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry.slug]);

  // Leaving safeguards while there are unsaved changes: beforeunload
  // for tab close/refresh, the data-router blocker above for Back,
  // Forward, links and programmatic navigation, and anchor-click
  // interception as fallback outside a data router. Every prompt lets
  // the applicant leave and discard — never a trap.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const onLinkClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey
        || event.shiftKey || event.altKey) return;
      const anchor = (event.target as HTMLElement).closest?.('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || !href.startsWith('/') || anchor.target === '_blank') return;
      if (!window.confirm('You have unsaved changes. Leave without saving your draft?')) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    if (!inDataRouter) document.addEventListener('click', onLinkClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onLinkClick, true);
    };
  }, [dirty, inDataRouter]);

  async function saveDraftHere() {
    if (savingRef.current) return; // one save at a time; no duplicates
    savingRef.current = true;
    const savedRevision = revisionRef.current;
    setSaving(true);
    setDraftNote('Saving draft…');
    const draftFiles: Record<string, DraftFile> = {};
    for (const [key, file] of Object.entries(files)) {
      draftFiles[key] = { blob: file, name: file.name };
    }
    try {
      await saveDraft(store, {
        slug: entry.slug,
        label: entry.examName,
        savedAt: Date.now(),
        files: draftFiles,
        confirmations,
        answers,
      });
      if (revisionRef.current === savedRevision) setDirty(false);
      setDraftNote('Draft saved on this device.');
    } catch (error) {
      // Failure: dirty stays set, work stays on the page, retry allowed.
      console.warn('Draft save failed.', error);
      setDraftNote(storageErrorMessage(error, 'save'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function validateOne(rule: DocumentRule, file: File) {
    setValidating((current) => ({ ...current, [rule.documentKey]: true }));
    try {
      const result = await validateDocument(rule, file);
      // Rapid replacement guard: an older validation finishing late must
      // never overwrite the newer file's result.
      setValidations((current) => (filesRef.current[rule.documentKey] === file
        ? { ...current, [rule.documentKey]: result } : current));
    } catch {
      if (filesRef.current[rule.documentKey] === file) {
        setNote('One file could not be checked. Try choosing it again.');
      }
    } finally {
      if (filesRef.current[rule.documentKey] === file) {
        setValidating((current) => ({ ...current, [rule.documentKey]: false }));
      }
    }
  }

  function removeFile(rule: DocumentRule) {
    setNote('');
    setDownloadNote('');
    setDirty(true);
    touchedRef.current.add(rule.documentKey);
    revisionRef.current += 1;
    const nextFiles = { ...filesRef.current };
    delete nextFiles[rule.documentKey];
    filesRef.current = nextFiles;
    setFiles(nextFiles);
    setValidations((current) => {
      const next = { ...current };
      delete next[rule.documentKey];
      return next;
    });
    setValidating((current) => ({ ...current, [rule.documentKey]: false }));
    setConfirmations((current) => {
      const next = { ...current };
      for (const check of rule.checks) delete next[confirmationKey(rule.documentKey, check.checkKey)];
      return next;
    });
  }

  function chooseFile(rule: DocumentRule, event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    replaceFile(rule, file);
  }

  function replaceFile(rule: DocumentRule, file: File, checked?: MachineResults) {
    setNote('');
    setDownloadNote('');
    setDirty(true);
    touchedRef.current.add(rule.documentKey);
    revisionRef.current += 1;
    filesRef.current = { ...filesRef.current, [rule.documentKey]: file };
    setFiles((current) => ({ ...current, [rule.documentKey]: file }));
    setValidations((current) => {
      const next = { ...current };
      if (checked) next[rule.documentKey] = checked;
      else delete next[rule.documentKey];
      return next;
    });
    setConfirmations((current) => {
      const next = { ...current };
      for (const check of rule.checks) delete next[confirmationKey(rule.documentKey, check.checkKey)];
      return next;
    });
    if (!checked) void validateOne(rule, file);
  }

  /** The checklist report for the thank-you page: one row per required
   *  upload document — downloaded ones Done, the rest Pending. */
  function buildChecklist(): ThankYouChecklist {
    return {
      examLabel: entry.examName,
      rows: requiredUploadRows.map((row) => {
        const rule = profile.rules.find((candidate) => candidate.documentKey === row.documentKey);
        return { label: rule?.label ?? row.documentKey, done: eligibleKeys.has(row.documentKey) };
      }),
    };
  }

  async function downloadAll() {
    const ready = readiness.eligibleFiles;
    if (!ready.length) return;
    setNote('');
    setDownloadNote('');
    if (ready.length === 1) {
      const rule = uploads.find(item => item.documentKey === ready[0].documentKey);
      if (rule) await downloadOne(rule);
      return;
    }
    const checklist = buildChecklist();
    const downloadRevision = revisionRef.current;
    await downloadAllZip({
      buildZip: () => buildEligibleZip(readiness.eligibleFiles, entry.slug),
      save: downloadBlob,
      fileName: entry.zipFileName,
      onSuccess: () => {
        // A download is not a draft save. Keep the editor and its leave
        // guard intact, including when edits arrived during ZIP assembly.
        if (dirty || revisionRef.current !== downloadRevision) return;
        try {
          sessionStorage.setItem(THANK_YOU_CHECKLIST_KEY, JSON.stringify(checklist));
        } catch {
          // Navigation state below still carries the checklist.
        }
        navigate('/thank-you', { state: { checklist } });
      },
      onFailure: () => setNote('We could not make the ZIP file. Download each file separately instead.'),
    });
  }

  async function downloadOne(rule: DocumentRule) {
    const file = files[rule.documentKey];
    if (!file) return;
    // Meaningful name (owner, 2026-12-08): "{exam-slug}-{document-key}.{ext}".
    // The extension comes from the detected format, never the original
    // filename: JPEG bytes named scan.pdf download as .jpg. Bytes are
    // handed over unchanged; unknown formats get no invented extension.
    const mime = await downloadMimeFor(file, validations[rule.documentKey]?.mime);
    const named = mime ? publicFileName(entry.slug, rule.documentKey, mime) : null;
    downloadBlob(file, named ?? `${entry.slug}-${rule.documentKey}`);
    setDownloadNote(`${rule.label} download started. Check your downloads folder.`);
  }

  function answerQuestion(key: string, value: string) {
    setDirty(true);
    touchedRef.current.add(`answer:${key}`);
    revisionRef.current += 1;
    setAnswers((current) => {
      const next = { ...current };
      if (!value) delete next[key];
      else next[key] = value === 'not-sure' ? entry.notSureValue : value === 'yes';
      return next;
    });
    // Changing applicability invalidates progress tied to the affected rules.
    setConfirmations((current) => {
      const next = { ...current };
      for (const rule of profile.rules.filter((r) => r.condition?.questionKey === key)) {
        delete next[entry.portalProgressKey(rule.documentKey)];
        for (const check of rule.checks) delete next[confirmationKey(rule.documentKey, check.checkKey)];
      }
      return next;
    });
  }

  const example = entry.slug === 'jee-main' && (
        <details className="text-sm space-y-2">
          <summary className="cursor-pointer py-3 font-semibold">JEE Main 2027 · How to correct a rejected file</summary>
          <p>For the Session 1 checklist, a 233,768-byte photo is too large. In our synthetic test, re-encoding the original gave 193,210 bytes. Check facial clarity before selecting the replacement.</p>
          <p>That same file size would still exceed the signature limit. Check each upload separately. For Class 10 evidence, choose the applicable certificate or marksheet and check both the minimum and maximum PDF size.</p>
          <p>Check your session’s bulletin for changes. <Link className="underline" to="/how-it-works">See how to interpret results</Link>.</p>
        </details>
      );

  function questionControl(key: string) {
    return (
      <label className="block text-sm font-semibold">
        {entry.conditionPrompts[key] ?? 'Does this apply to you?'}
        <select
          className="input mt-1 block"
          id={`question-${key}`}
          value={answers[key] === undefined ? '' : answers[key] === entry.notSureValue ? 'not-sure' : answers[key] === true ? 'yes' : 'no'}
          onChange={(event) => answerQuestion(key, event.currentTarget.value)}
        >
          <option value="">Choose one</option>
          <option value="yes">Applies to me</option>
          <option value="no">Doesn’t apply</option>
          <option value="not-sure">Not sure</option>
        </select>
      </label>
    );
  }

  return (
    <>
      {inDataRouter && <NavigationBlocker dirty={dirty} />}
    <section className="exam-checklist space-y-4 pb-0 lg:pb-24">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2 md:space-y-4">
          {!compact && <Link className="inline-flex min-h-[44px] items-center py-2 text-primary underline" to={entry.categoryPath}>{entry.categoryLabel}</Link>}
          <h1 className="type-h1">{compact ? entry.examName : entry.pageHeading}
            {compact && entry.profile.scope.sessionKey === 'session-1' && ' · Session 1'}
          </h1>
          {entry.slug === 'jee-main' && entry.profile.scope.cycleKey === '2027'
            && entry.profile.scope.sessionKey === 'session-1' && <FollowJee />}
          {isCgl2026(entry) && (
            <p className="text-sm">
              {compact ? <strong>Applications closed </strong> : <><strong>2026 applications closed.</strong> The reopened window ended on{' '}</>}
              <time dateTime="2026-06-25T23:00:00+05:30">25 June 2026 at 23:00 IST</time>.{' '}
              <a className={compact ? 'inline-flex min-h-[44px] items-center text-primary underline' : 'text-primary underline'} href="https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/CGLE_Reopen_23062026.pdf">SSC reopening notice</a>
            </p>
          )}
          {compact ? <p className="text-sm">Check session · Portal byte limits may differ.</p> :
          <p className="text-sm">Check the notice and review date in each document’s Details. If your year or session differs, verify the rules before using these limits.</p>}
          <div>
            <p className="font-semibold" role="status">
              {readyCount} of {totalCount} {compact ? 'ready · Files stay on this device' : 'checklist items ready'}
            </p>
            <div
              className="mt-1 h-2 w-full overflow-hidden rounded bg-primary-subtle"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={totalCount}
              aria-valuenow={readyCount}
              aria-label="Checklist items ready"
              aria-valuetext={`${readyCount} of ${totalCount} checklist items ready`}
            >
              <div
                className="h-full bg-primary"
                style={{ width: totalCount ? `${(readyCount / totalCount) * 100}%` : '0%' }}
              />
            </div>
          </div>
          {!compact && <>
            <p className="text-sm text-secondary">Files are processed in this browser, not uploaded.</p>
            {downloadHelp}
          </>}
        </div>
        {!compact && toolsLink}
      </div>

      <JeeApplicationReadiness scope={profile.scope} />

      <h2 className={compact ? 'sr-only' : 'type-h3'}>Prepare these documents</h2>
      {!compact && example}
      {uploads.map((rule) => {
        const row = rowFor(rule.documentKey);
        const file = files[rule.documentKey];
        const notApplicable = row?.applicability === 'NOT_APPLICABLE';
        const answered = row?.applicability !== 'UNANSWERED';
        const alternative = uploads.find(candidate => candidate.replaces === rule.documentKey);
        const pickerLabel = file ? 'Change file' : compact ? 'Choose ' + (downloadNames[rule.documentKey] ?? 'file') : 'Choose file';
        const tool = toolHref(entry, rule);
        const resize = compact && !!tool && rule.preparationMethod !== 'EXTERNAL_FILE';
        const status = file && answered ? statusText(rule, row, !!validating[rule.documentKey], compact) : null;
        const toolLink = tool && (
          <p>
            <Link to={tool.href} target="_blank" rel="noopener noreferrer" className={compact && !resize ? 'btn-ghost' : 'btn-secondary'}>
              {compact ? <>
                {tool.label === 'PDF Tools' ? 'PDF tools' : 'Resize'}
                <span aria-hidden="true">↗</span>
                <span className="sr-only"> {rule.label} (new tab)</span>
              </> : 'Open ' + tool.label}
            </Link>
            {!compact && entry.slug.startsWith('ibps-') && rule.preparationMethod !== 'PHOTO' && rule.preparationMethod !== 'SIGNATURE' && (
              <span className="ml-2 text-xs text-secondary">
                {tool.href.includes('?preset=') && 'Size limits filled in. '}Opens in a new tab.
              </span>
            )}
          </p>
        );
        const unverified = technicalUnverifiedAspects(rule);
        const displayedLimit = answered && !notApplicable && unverified.length ? missingLimitLine(entry, rule) : undefined;
        const specs = specLine(rule);
        const boundaryWarning = file && sizeBoundaryWarning(rule, file.size);
        const feedback = file ? entry.formatFeedback(rule, file, validations[rule.documentKey]) : '';
        // Only the actionable "needs changes" feedback stays visible; the
        // rest of the format feedback is covered by the status line and the
        // per-check rows in Details.
        const showFeedback = !!file && feedback.startsWith('Needs changes');
        return (
          <article className="card space-y-2" key={rule.documentKey}>
            <h3 className="type-h4">
              {cardHeading(entry, rule)}{' '}
              <span className="ml-1 inline-block rounded-full border border-line-strong px-2 py-0.5 align-middle text-xs font-semibold">
                {requirednessLabel(rule, row?.applicability)}
              </span>
            </h3>
            {compact && !notApplicable && specs && <MobileLimits rule={rule} />}
            {!notApplicable && rule.instructions && (compact
              ? <MobileInstructions entry={entry} rule={rule} />
              : <p className="text-sm text-secondary">{promptFor(entry, rule)}</p>)}
            {compact && !notApplicable && isCgl2026(entry) && alternative?.condition && (
              <button type="button" className="min-h-[44px] text-left font-semibold text-primary underline"
                onClick={() => document.getElementById('question-' + alternative.condition!.questionKey)?.focus()}>
                PwD(VH)? Thumb impression option
              </button>
            )}
            {ownsQuestion(rule) && questionControl(rule.condition!.questionKey)}
            {notApplicable ? (
              <p className="font-semibold" role="status">{statusText(rule, row)}</p>
            ) : (
              <>
                {status && <p className="font-semibold" role="status">{status}</p>}
                {answered && (
                  <div className="space-y-2">
                    {unverified.length > 0 && (
                      <p className="text-sm text-secondary">
                        {compact ? <>
                          <strong>Check the {entry.authorityName} portal.</strong>{' '}
                          {entry.authorityName === 'UPSC'
                            ? 'Format, size and dimensions unspecified. No technical limits verified.'
                            : 'Cannot verify ' + unverified.join(' or ') + '.'}
                        </> : <>
                        {entry.authorityName === 'UPSC' && 'The notice does not specify format, file size or dimensions. '}
                        {displayedLimit
                          ? displayedLimit + ' The toolkit cannot check these limits.'
                          : 'The toolkit cannot verify ' + unverified.join(' or ') + '.'}
                        {' '}Check the official {entry.authorityName} portal instructions.
                        </>}
                      </p>
                    )}
                    {!compact && toolLink}
                    <div className={resize
                      ? 'exam-file-actions w-fit'
                      : compact ? 'flex flex-wrap items-center gap-2' : undefined}>
                      {!compact && specs && <span className="mt-1 block text-xs font-normal text-secondary">{specs}</span>}
                      <input
                        id={`exam-file-${rule.documentKey}`}
                        className="file-picker-input sr-only"
                        type="file"
                        accept={acceptFor(rule)}
                        aria-label={compact ? pickerLabel + ' — ' + rule.label : `Choose your file for ${rule.label}`}
                        onChange={(event) => chooseFile(rule, event)}
                      />
                      <label
                        htmlFor={`exam-file-${rule.documentKey}`}
                        className={compact ? 'file-picker-label btn-primary cursor-pointer' : 'file-picker-label btn-secondary mt-2 inline-flex cursor-pointer'}
                      >
                        {pickerLabel}
                      </label>
                      {compact && (!file || resize) && toolLink}
                    </div>
                    {file && (
                      <p className="text-sm text-secondary" role="status">
                        Selected: {file.name} ({formatFileSize(file.size)})
                      </p>
                    )}
                    {showFeedback && <p className="text-sm">{displayUnits(feedback)}</p>}
                    {compact && file && row?.status === 'NEEDS_CHANGES' && rule.checks.map(check =>
                      row.checks.some(result => result.checkKey === check.checkKey && result.outcome === 'NEEDS_CHANGES') &&
                        <p className="text-sm text-danger" key={check.checkKey}>
                          <strong>{checkRowLabel(check)}</strong> — {failedCheckFix(check, file)}
                        </p>
                    )}
                    {file && !validating[rule.documentKey] && row?.status === 'NEEDS_CHANGES'
                      && validations[rule.documentKey]?.file === file && (
                      <DocumentCorrection file={file} validation={validations[rule.documentKey]!} spec={specs}
                        onApply={(copy, checked) => {
                          if (filesRef.current[rule.documentKey] !== file || checked.file !== copy || checked.rule !== rule) return;
                          replaceFile(rule, copy, checked);
                          document.getElementById('exam-file-' + rule.documentKey)?.focus();
                        }} />
                    )}
                    {boundaryWarning && (
                      <p className="rounded border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-text" role="note">
                        {displayUnits(boundaryWarning)}
                      </p>
                    )}
                    {(!compact || file) && rule.checks.filter((check) => check.kind === 'APPLICANT_CONFIRMATION').map((check) => {
                      const key = confirmationKey(rule.documentKey, check.checkKey);
                      const enabled = confirmationEnabled(rule, row, file, validations[rule.documentKey], !!confirmations[key]);
                      const needsTick = enabled && !confirmations[key] && check.enforcement === 'MANDATORY'
                        && row?.status === 'AWAITING_CONFIRMATION' && !row.mandatoryReady;
                      const hintId = needsTick ? 'zip-confirm-' + key : undefined;
                      return (
                        <label key={check.checkKey} className="flex min-h-[44px] items-center gap-2 text-sm">
                          <input
                            className={needsTick ? 'h-5 w-5 shrink-0 zip-attention' : 'h-5 w-5 shrink-0'}
                            aria-describedby={hintId}
                            type="checkbox"
                            checked={!!confirmations[key]}
                            disabled={!enabled}
                            onChange={(event) => {
                              const checked = event.currentTarget.checked;
                              setDirty(true);
                              touchedRef.current.add(key);
                              revisionRef.current += 1;
                              setConfirmations((current) => ({
                                ...current, [key]: checked,
                              }));
                            }}
                          />
                          {compact && rule.documentKey === 'handwritten-declaration'
                            ? confirmationText(entry, rule, check).replace('text in Details', 'text above')
                            : confirmationText(entry, rule, check)}
                          {needsTick && (
                            <span hidden id={hintId}>
                              Tick this box before downloading this file individually or with other ready files.
                            </span>
                          )}
                        </label>
                      );
                    })}
                    {compact && file && !resize && toolLink}
                    {file && (
                      <p className={compact && eligibleKeys.has(rule.documentKey) ? 'exam-file-actions' : 'flex flex-wrap gap-2'}>
                        {eligibleKeys.has(rule.documentKey) && (
                          <button type="button" className="btn-secondary" onClick={() => void downloadOne(rule)}>
                            Download {downloadNames[rule.documentKey] ?? rule.label}
                          </button>
                        )}
                        <button type="button" className={compact ? 'btn-secondary' : 'btn-ghost'} onClick={() => removeFile(rule)}>
                          Remove file
                        </button>
                      </p>
                    )}
                    {file && !validating[rule.documentKey] && (
                      <Class10Comparison rule={rule} file={file} validation={validations[rule.documentKey]} />
                    )}
                  </div>
                )}
              </>
            )}
            <CardDetails compact={compact} entry={entry} rule={rule} row={row}
              inlineInstructions={compact && !notApplicable && (rule.documentKey === 'handwritten-declaration'
                || !!rule.condition || rule.documentKey === 'thumb-impression')}
              file={notApplicable ? undefined : file} displayedLimit={displayedLimit} />
          </article>
        );
      })}

      {portalSteps.length > 0 && (
        <>
          <h3 className="type-h4">On the official portal</h3>
          <ul className="space-y-3">
            {portalSteps.map((rule) => {
              const row = rowFor(rule.documentKey);
              const progressKey = entry.portalProgressKey(rule.documentKey);
              const notApplicable = row?.applicability === 'NOT_APPLICABLE';
              const answered = row?.applicability !== 'UNANSWERED';
              return (
                <li className="card space-y-2" key={rule.documentKey}>
                  {!notApplicable && (
                    <>
                      <p className="font-semibold">{cardHeading(entry, rule)}</p>
                      {rule.instructions && <p className="text-sm text-secondary">{promptFor(entry, rule)}</p>}
                    </>
                  )}
                  {ownsQuestion(rule) && questionControl(rule.condition!.questionKey)}
                  {notApplicable ? (
                    <p className="text-sm font-semibold" role="status">Doesn’t apply to you — nothing to do.</p>
                  ) : !answered ? null : (
                    <>
                      <p>
                        <a className="inline-flex min-h-[44px] items-center py-2 text-primary underline" href={entry.portalUrl} target="_blank" rel="noopener noreferrer">
                          Open the official {entry.authorityName} portal
                        </a>
                      </p>
                      <label className="flex min-h-[44px] items-center gap-2 text-sm">
                        <input
                          className="h-5 w-5 shrink-0"
                          type="checkbox"
                          checked={!!confirmations[progressKey]}
                          onChange={(event) => {
                            const checked = event.currentTarget.checked;
                            setDirty(true);
                            touchedRef.current.add(progressKey);
                            revisionRef.current += 1;
                            setConfirmations((current) => ({
                              ...current, [progressKey]: checked,
                            }));
                          }}
                        />
                        I completed this step on the official website (not checked here)
                      </label>
                    </>
                  )}
                  <CardDetails compact={compact} entry={entry} rule={rule} row={row} file={undefined} />
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div ref={actionsRef} className="exam-actions sticky bottom-0 z-10 -mx-4 rounded-xl border border-line bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex w-full max-w-content flex-wrap items-center gap-3">
          <button
            type="button"
            className={compact ? 'btn-primary justify-self-start' : 'btn-primary'}
            aria-label={compact ? downloadLabel + ', ' + downloadScope : undefined}
            disabled={fileCount === 0}
            onClick={() => void downloadAll()}
          >
            {downloadLabel}
          </button>
          {fileCount === 0 && (
            <p className="text-sm" role="status">
              {readiness.rows.some((row) => !row.mandatoryReady && row.status === 'AWAITING_CONFIRMATION')
                ? 'Tick required confirmations and resolve any remaining file issues.'
                : Object.keys(files).length > 0
                  ? 'Finish the steps above to download.'
                  : 'Add a document above to download.'}
            </p>
          )}
          {note && <p role="alert" className="text-sm">{note}</p>}
          {downloadNote && <p role="status" className="sr-only">{downloadNote}</p>}
          {draftNote && <span className="text-sm" role="status">{draftNote}</span>}
          <div className="ml-auto flex gap-3">
            <button
              type="button"
              className="btn-secondary"
              disabled={saving}
              onClick={() => void saveDraftHere()}
            >
              {saving ? 'Saving…' : 'Save Draft'}
            </button>
          </div>
        </div>
      </div>

      {compact && <>
        <details>
          <summary className="cursor-pointer py-3 text-sm font-semibold">Automatic checks and downloads</summary>
          {downloadHelp}
          <p className="text-sm text-secondary">Ready to download means you can save the file. Portal acceptance is not guaranteed.</p>
        </details>
        {example}
        {toolsLink}
        <Link className="flex min-h-[44px] items-center text-primary underline" to={entry.categoryPath}>{entry.categoryLabel}</Link>
      </>}
      <footer className="space-y-1 text-xs text-secondary">
        <p>We reviewed these requirements using {entry.sourceDescription}.</p>
        <p>
          Check the{' '}
          <a className="inline-flex min-h-[44px] items-center py-2 text-primary underline" href={entry.officialSiteUrl} target="_blank" rel="noopener noreferrer">
            {entry.officialSiteLabel}
          </a>{' '}
          before you apply.
        </p>
      </footer>
    </section>
    </>
  );
}
