import { useEffect, useState, type ChangeEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ActiveProfile, Answer, DocumentCheck, DocumentRule } from '../modelB/api';
import {
  parsePrintedKbBounds, printedFormat, printedSizeRange, sizeBoundaryWarning, sourcesForRule,
} from '../modelB/draftProfile';
import type { ExamProfileEntry } from '../modelB/profiles';
import {
  buildEligibleZip, confirmationKey, evaluateChecklist, publicFileName, validateDocument,
  type CheckOutcome, type MachineResults, type RuleResult,
} from '../modelB/policy';
import {
  draftStore, formatDraftDate, loadDraft, saveDraft,
  type DraftFile,
} from '../drafts/drafts';
import { downloadBlob } from '../processing/image';
import { THANK_YOU_CHECKLIST_KEY, type ThankYouChecklist } from './ThankYouPage';

/**
 * The combined one-page exam flow (owner feedback, 2026-12-06): clicking an
 * exam lands directly on ONE page that shows the requirements WITH the
 * preparation tools in place — no intermediate "view requirements" step.
 *
 * Layout (simplified 2026-12-07, owner feedback — the page should be easy
 * to scan, not "clumsy"):
 *   - Header: title, one line saying what the page does, and a live
 *     "X of Y documents ready" progress summary on the left, with the
 *     "Independent document tools" button at the top right (owner,
 *     2026-12-07 — it moved here from the category page).
 *   - "Prepare these documents" — one card per document showing only what
 *     the applicant acts on: name, one spec line, tool button, file picker,
 *     one status line, confirmations, per-file download. Instructions,
 *     official sources and per-check results live in a collapsed "Details"
 *     disclosure. The Option B boundary warning and any "Needs changes"
 *     message stay visible — they are actions, not details. Steps that
 *     happen on the authority's portal are one line each under
 *     "On the official portal".
 *   - "Files to upload with your application" — a compact reference list:
 *     one row per document (name, format, size, official source link).
 *   - Footer: the honesty lines, one short line each.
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
 * Downloads and drafts (owner directions, 2026-12-08): the ZIP holds
 * every file that is Ready — partial downloads are allowed — and its
 * button states the count ("Download 3 ready documents"). Files are
 * named "{exam-slug}-{document-key}.{ext}". After a Download All, the
 * thank-you page shows a checklist of what was downloaded and what is
 * still pending. "Save Draft" keeps the current files in this browser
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
  PHOTO: { href: '/tools/photo', label: 'Photo Maker' },
  SIGNATURE: { href: '/tools/signature', label: 'Signature Maker' },
  THUMB_IMPRESSION: { href: '/tools/thumb', label: 'Thumb Impression Maker' },
  DECLARATION: { href: '/tools/declaration', label: 'Declaration Maker' },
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

const MAKER_SHORT_NAME: Partial<Record<DocumentRule['preparationMethod'], string>> = {
  PHOTO: 'photo',
  SIGNATURE: 'signature',
  THUMB_IMPRESSION: 'thumb impression',
  DECLARATION: 'declaration',
};

/** Short everyday name for a document, from its published label. */
function shortName(rule: DocumentRule): string {
  const label = rule.label.replace(/^scanned\s+/i, '');
  // Lower-case the first letter for mid-sentence use, unless the label
  // starts with an acronym ("SSC/ SSLC/ … certificate" keeps its capitals).
  return label.length > 1 && /[a-z]/.test(label[1]) ? label[0].toLowerCase() + label.slice(1) : label;
}

/**
 * Empty-state status (owner feedback, 2026-12-07): students did not
 * understand "Not started yet", so the line is a plain action built only
 * from the document's own published format and size range. A part the
 * research does not print is simply left out — never invented.
 */
function emptyStateText(rule: DocumentRule): string {
  const printedRange = printedSizeRange(rule);
  const range = printedRange && parsePrintedKbBounds(printedRange) ? printedRange : null;
  const printedFmt = printedFormat(rule);
  const format = printedFmt && !/not stated/i.test(printedFmt) ? printedFmt : null;
  const maker = MAKER_SHORT_NAME[rule.preparationMethod];
  if (maker) return range ? `Resize your ${maker} here to ${range}.` : `Resize your ${maker} here.`;
  const spec = [format, range].filter(Boolean).join(' · ');
  const tail = spec ? ` — ${spec}.` : '.';
  return rule.fulfillment === 'TOOLKIT'
    ? `Make your ${shortName(rule)} here${tail}`
    : `Add your ${shortName(rule)} here${tail}`;
}

function statusText(entry: ExamProfileEntry, rule: DocumentRule, row: RuleResult | undefined, file: File | undefined): string {
  if (row?.applicability === 'NOT_APPLICABLE') return 'Doesn’t apply to you — nothing to prepare.';
  if (row?.applicability === 'UNANSWERED') return 'Answer the question first.';
  if (rule.fulfillment === 'OFFICIAL_PORTAL') return `Complete this step on the official ${entry.authorityName} portal.`;
  if (!file) return emptyStateText(rule);
  if (row?.status === 'NEEDS_CHANGES') return 'Needs changes — open Details to see what to fix.';
  if (row?.status === 'PASS' || row?.status === 'CONFIRMED') return 'Ready.';
  if (row?.status === 'AWAITING_CONFIRMATION') {
    return 'Checks passed. Tick the confirmation below to finish.';
  }
  return 'Could not check this file — compare it with the official instructions.';
}

/** One spec line for a card or list row: "JPG/JPEG · 10–200 kB". */
function specLine(rule: DocumentRule): string {
  return `${printedFormat(rule) ?? 'See the official bulletin'} · ${printedSizeRange(rule) ?? 'See the official bulletin'}`;
}

function checkRowLabel(check: DocumentCheck): string {
  if (check.field === 'FORMAT') return `Format — ${check.sourceValueText ?? 'as published'}`;
  if (check.field === 'FILE_BYTES') return `Size — ${check.sourceValueText ?? 'as published'}`;
  if (check.field === 'WIDTH_PX') return `Width — ${check.sourceValueText ?? 'as published'}`;
  if (check.field === 'HEIGHT_PX') return `Height — ${check.sourceValueText ?? 'as published'}`;
  if (check.kind === 'APPLICANT_CONFIRMATION') {
    return typeof check.value === 'string' ? check.value : 'Your confirmation';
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

function SourceLine({ profile, rule }: { profile: ActiveProfile; rule: DocumentRule }) {
  const sources = sourcesForRule(profile, rule);
  if (sources.length === 0) return null;
  return (
    <p className="text-xs text-secondary">
      Official source:{' '}
      {sources.slice(0, 2).map((source, index) => (
        <span key={source.key}>
          {index > 0 && '; '}
          <a className="text-primary underline" href={source.url} target="_blank" rel="noopener noreferrer">
            {source.title} — {source.locator}
          </a>
        </span>
      ))}
    </p>
  );
}

/** Collapsed secondary detail: instructions, tool note, check results, sources. */
function CardDetails({
  entry, rule, row, file, hasTool,
}: {
  entry: ExamProfileEntry;
  rule: DocumentRule;
  row: RuleResult | undefined;
  file: File | undefined;
  hasTool: boolean;
}) {
  const outcomeFor = (checkKey: string) => row?.checks.find((check) => check.checkKey === checkKey)?.outcome;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer font-semibold text-primary">Details</summary>
      <div className="space-y-2 pt-2">
        {rule.instructions && <p>{rule.instructions}</p>}
        {hasTool && (
          <p className="text-xs text-secondary">Opens in a new tab, with the size range pre-filled.</p>
        )}
        {file && (
          <ul className="space-y-1">
            {rule.checks.map((check) => {
              const outcome = outcomeFor(check.checkKey);
              return (
                <li key={check.checkKey}>
                  {checkRowLabel(check)}:{' '}
                  <span className="font-semibold">{outcome ? OUTCOME_TEXT[outcome] : 'Not checked yet'}</span>
                </li>
              );
            })}
          </ul>
        )}
        <SourceLine profile={entry.profile} rule={rule} />
      </div>
    </details>
  );
}

/**
 * The Download All flow (thank-you page, owner 2026-12-08): the ZIP is
 * built first and handed to the browser second; only then does the
 * applicant land on the thank-you page. If the build fails, onFailure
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

/**
 * The Download button's words (owner, 2026-12-08): the button says how
 * many documents it will download. With nothing ready it keeps the
 * plain "Download All (ZIP)" label and stays disabled; with some ready
 * it offers just those; with every required document ready it says so.
 */
export function zipButtonLabel(eligibleCount: number, allRequiredReady: boolean): string {
  if (eligibleCount === 0) return 'Download All (ZIP)';
  return allRequiredReady
    ? `Download all ${eligibleCount} documents`
    : `Download ${eligibleCount} ready documents`;
}

export default function ExamProfilePage({ entry }: { entry: ExamProfileEntry }) {
  const navigate = useNavigate();
  const profile = entry.profile;
  const [answers, setAnswers] = useState<Answers>({});
  const [files, setFiles] = useState<Files>({});
  const [validations, setValidations] = useState<Validations>({});
  const [confirmations, setConfirmations] = useState<Confirmations>({});
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState('');
  // Drafts (owner, 2026-12-08): "dirty" means the files/confirmations on
  // the page differ from the last save (or restore) of this exam's draft.
  const [dirty, setDirty] = useState(false);
  const [draftNote, setDraftNote] = useState('');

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

  // Live progress: a document counts as ready when its file is in the ready
  // set, or — for portal steps — when the applicant has marked it done.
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

  // Restore this exam's draft, if one is saved on this device. Restored
  // files go through the normal validation path below — a draft never
  // fakes a Ready state. Expired drafts are deleted by loadDraft.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const draft = await loadDraft(draftStore(), entry.slug, Date.now());
        if (cancelled || !draft) return;
        const restoredFiles: Files = {};
        for (const [key, stored] of Object.entries(draft.files)) {
          restoredFiles[key] = new File([stored.blob], stored.name, { type: stored.blob.type });
        }
        if (Object.keys(restoredFiles).length === 0 && Object.keys(draft.confirmations).length === 0) return;
        setFiles(restoredFiles);
        setConfirmations(draft.confirmations);
        setDirty(false);
        setDraftNote(`Draft restored — saved ${formatDraftDate(draft.savedAt)}.`);
        const results: Validations = {};
        for (const rule of profile.rules) {
          const file = restoredFiles[rule.documentKey];
          if (file && rule.fulfillment !== 'OFFICIAL_PORTAL') {
            results[rule.documentKey] = await validateDocument(rule, file);
          }
        }
        if (!cancelled) setValidations(results);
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

  // Leaving safeguards while there are unsaved changes: a best-effort
  // browser warning on tab close, and a confirmation when an in-app link
  // is clicked. (useBlocker needs a data router; this app uses
  // BrowserRouter, so link clicks are intercepted directly.) Every
  // prompt lets the applicant leave and discard — never a trap.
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
    document.addEventListener('click', onLinkClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onLinkClick, true);
    };
  }, [dirty]);

  async function saveDraftHere() {
    const draftFiles: Record<string, DraftFile> = {};
    for (const [key, file] of Object.entries(files)) {
      draftFiles[key] = { blob: file, name: file.name };
    }
    try {
      await saveDraft(draftStore(), {
        slug: entry.slug,
        label: entry.examName,
        savedAt: Date.now(),
        files: draftFiles,
        confirmations,
      });
      setDirty(false);
      setDraftNote('Draft saved on this device.');
    } catch {
      setDraftNote('Draft could not be saved in this browser.');
    }
  }

  async function validateOne(rule: DocumentRule, file: File) {
    try {
      const result = await validateDocument(rule, file);
      setValidations((current) => (current[rule.documentKey]?.file === file || files[rule.documentKey] === file
        ? { ...current, [rule.documentKey]: result } : current));
    } catch {
      setNote('One file could not be checked. Try choosing it again.');
    }
  }

  async function validateAll() {
    if (checking) return;
    setChecking(true);
    setNote('');
    try {
      for (const rule of profile.rules) {
        const file = files[rule.documentKey];
        if (file && rule.fulfillment !== 'OFFICIAL_PORTAL') await validateOne(rule, file);
      }
    } finally {
      setChecking(false);
    }
  }

  function chooseFile(rule: DocumentRule, event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setDirty(true);
    setFiles((current) => ({ ...current, [rule.documentKey]: file }));
    setValidations((current) => {
      const next = { ...current };
      delete next[rule.documentKey];
      return next;
    });
    setConfirmations((current) => {
      const next = { ...current };
      for (const check of rule.checks) delete next[confirmationKey(rule.documentKey, check.checkKey)];
      return next;
    });
    void validateOne(rule, file);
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
    // Partial downloads (owner, 2026-12-08): the ZIP holds every file
    // that is Ready now, even if some required documents are missing.
    if (readiness.eligibleFiles.length === 0) return;
    const checklist = buildChecklist();
    await downloadAllZip({
      buildZip: () => buildEligibleZip(readiness.eligibleFiles, entry.slug),
      save: downloadBlob,
      fileName: entry.zipFileName,
      onSuccess: () => {
        try {
          sessionStorage.setItem(THANK_YOU_CHECKLIST_KEY, JSON.stringify(checklist));
        } catch {
          // Navigation state below still carries the checklist.
        }
        navigate('/thank-you', { state: { checklist } });
      },
      onFailure: () => setNote('The ZIP could not be created. Download each file individually instead.'),
    });
  }

  function downloadOne(rule: DocumentRule) {
    const file = files[rule.documentKey];
    if (!file) return;
    // Meaningful name (owner, 2026-12-08): "{exam-slug}-{document-key}.{ext}".
    const mime = validations[rule.documentKey]?.mime ?? (file.type || null);
    const named = mime ? publicFileName(entry.slug, rule.documentKey, mime) : null;
    if (named) {
      downloadBlob(file, named);
      return;
    }
    const extension = /\.([a-z0-9]{1,8})$/i.exec(file.name)?.[0] ?? '';
    downloadBlob(file, `${entry.slug}-${rule.documentKey}${extension.toLowerCase()}`);
  }

  function answerQuestion(key: string, value: string) {
    setDirty(true);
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

  function questionControl(key: string) {
    return (
      <label className="block text-sm font-semibold">
        {entry.conditionPrompts[key] ?? 'Does this apply to you?'}
        <select
          className="input mt-1 block"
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
    <section className="space-y-4 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-4">
          <Link className="text-primary underline" to={entry.categoryPath}>{entry.categoryLabel}</Link>
          <h1 className="type-h1">{entry.pageHeading}</h1>
          <p>
            Prepare every document for your {entry.examName} application here — checked against
            the official rules.
          </p>
          <div>
            <p className="font-semibold" role="status">
              {readyCount} of {totalCount} documents ready
            </p>
            <div
              className="mt-1 h-2 w-full overflow-hidden rounded bg-primary-subtle"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={totalCount}
              aria-valuenow={readyCount}
              aria-label="Documents ready"
            >
              <div
                className="h-full bg-primary"
                style={{ width: totalCount ? `${(readyCount / totalCount) * 100}%` : '0%' }}
              />
            </div>
          </div>
        </div>
        <Link className="btn-primary" to="/tools">Independent document tools</Link>
      </div>

      <h2 className="type-h3">Prepare these documents</h2>

      {uploads.map((rule) => {
        const row = rowFor(rule.documentKey);
        const file = files[rule.documentKey];
        const notApplicable = row?.applicability === 'NOT_APPLICABLE';
        const answered = row?.applicability !== 'UNANSWERED';
        const tool = toolHref(entry, rule);
        const feedback = file ? entry.formatFeedback(rule, file, validations[rule.documentKey]) : '';
        // Only the actionable "needs changes" feedback stays visible; the
        // rest of the format feedback is covered by the status line and the
        // per-check rows in Details.
        const showFeedback = !!file && feedback.startsWith('Needs changes');
        return (
          <article className="card space-y-2" key={rule.documentKey}>
            <h3 className="type-h4">{rule.label}</h3>
            {ownsQuestion(rule) && questionControl(rule.condition!.questionKey)}
            {notApplicable ? (
              <p className="font-semibold" role="status">{statusText(entry, rule, row, file)}</p>
            ) : (
              <>
                <p className="text-sm">{specLine(rule)}</p>
                <p className="font-semibold" role="status">{statusText(entry, rule, row, file)}</p>
                {answered && (
                  <div className="space-y-2">
                    {tool && (
                      <p>
                        <Link to={tool.href} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                          Open {tool.label}
                        </Link>
                      </p>
                    )}
                    <label className="block text-sm font-semibold">
                      Choose your file
                      <input className="input mt-1 block" type="file" onChange={(event) => chooseFile(rule, event)} />
                    </label>
                    {showFeedback && <p className="text-sm">{feedback}</p>}
                    {file && sizeBoundaryWarning(rule, file.size) && (
                      <p className="rounded border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-text" role="note">
                        {sizeBoundaryWarning(rule, file.size)}
                      </p>
                    )}
                    {rule.checks.filter((check) => check.kind === 'APPLICANT_CONFIRMATION').map((check) => {
                      const key = confirmationKey(rule.documentKey, check.checkKey);
                      return (
                        <label key={check.checkKey} className="flex gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={!!confirmations[key]}
                            disabled={!file}
                            onChange={(event) => {
                              setDirty(true);
                              setConfirmations((current) => ({
                                ...current, [key]: event.currentTarget.checked,
                              }));
                            }}
                          />
                          I confirm: {typeof check.value === 'string' ? check.value : check.sourceValueText}
                        </label>
                      );
                    })}
                    {file && (
                      <p>
                        <button type="button" className="btn-secondary" onClick={() => downloadOne(rule)}>
                          Download {rule.label}
                        </button>
                      </p>
                    )}
                  </div>
                )}
                <CardDetails entry={entry} rule={rule} row={row} file={file} hasTool={!!tool} />
              </>
            )}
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
                  {ownsQuestion(rule) && questionControl(rule.condition!.questionKey)}
                  <p className="text-sm">
                    {rule.label} — on the{' '}
                    <a className="text-primary underline" href={entry.portalUrl} target="_blank" rel="noopener noreferrer">
                      official {entry.authorityName} portal
                    </a>
                    .
                  </p>
                  {notApplicable ? (
                    <p className="text-sm font-semibold" role="status">Doesn’t apply to you — nothing to do.</p>
                  ) : answered ? (
                    <label className="flex gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={!!confirmations[progressKey]}
                        onChange={(event) => {
                          setDirty(true);
                          setConfirmations((current) => ({
                            ...current, [progressKey]: event.currentTarget.checked,
                          }));
                        }}
                      />
                      Mark done (self-reported — not checked here)
                    </label>
                  ) : (
                    <p className="text-sm font-semibold" role="status">Answer the question first.</p>
                  )}
                  <CardDetails entry={entry} rule={rule} row={row} file={undefined} hasTool={false} />
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-surface px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex w-full max-w-content flex-wrap items-center gap-3">
          <button type="button" className="btn-secondary" disabled={checking} onClick={() => void validateAll()}>
            {checking ? 'Checking…' : 'Check all files'}
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={readiness.eligibleFiles.length === 0}
            onClick={() => void downloadAll()}
          >
            {zipButtonLabel(readiness.eligibleFiles.length, allRequiredReady)}
          </button>
          {readiness.eligibleFiles.length === 0 && (
            <p className="text-sm" role="status">
              Add a document above to download.
            </p>
          )}
          {note && <p role="alert" className="text-sm">{note}</p>}
        </div>
        <div className="mx-auto mt-2 flex w-full max-w-content flex-wrap items-center gap-3">
          {dirty && (
            <span className="text-sm font-semibold" role="status">Unsaved changes</span>
          )}
          {draftNote && <span className="text-sm" role="status">{draftNote}</span>}
          <span className="text-xs text-secondary">
            Drafts stay in this browser, on this device only. Nothing is uploaded.
          </span>
          <div className="ml-auto flex gap-3">
            <button type="button" className="btn-secondary" onClick={() => void saveDraftHere()}>
              Save Draft
            </button>
            <Link className="btn-secondary" to="/drafts">My Drafts</Link>
          </div>
        </div>
      </div>

      <h2 className="type-h3">Files to upload with your application</h2>
      <ul className="card divide-y divide-line p-0">
        {uploads.map((rule) => {
          const source = sourcesForRule(profile, rule)[0];
          return (
            <li key={rule.documentKey} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 sm:px-5">
              <span className="font-semibold">{rule.label}</span>
              <span className="text-sm">{specLine(rule)}</span>
              {rule.requiredness === 'CONDITIONAL' && (
                <span className="text-sm text-secondary">Only if it applies to you</span>
              )}
              {rule.requiredness === 'OPTIONAL' && (
                <span className="text-sm text-secondary">Optional</span>
              )}
              {source && (
                <a className="text-sm text-primary underline" href={source.url} target="_blank" rel="noopener noreferrer">
                  Official source
                </a>
              )}
            </li>
          );
        })}
      </ul>

      <footer className="space-y-1 text-xs text-secondary">
        <p>Reviewed draft, researched from {entry.sourceDescription}.</p>
        <p>
          {entry.authorityName} does not define whether 1 kB means 1,000 or 1,024 bytes. Sizes
          here count 1 kB as 1,000 bytes, so a file near a limit may be treated differently by
          the portal.
        </p>
        <p>{entry.checksNote}</p>
        <p>Your files stay in this tab — nothing is uploaded.</p>
        <p>
          Check the{' '}
          <a className="text-primary underline" href={entry.officialSiteUrl} target="_blank" rel="noopener noreferrer">
            {entry.officialSiteLabel}
          </a>{' '}
          before you apply.
        </p>
      </footer>
    </section>
  );
}
