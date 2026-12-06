import { useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Answer, DocumentRule } from '../modelB/api';
import {
  JEE_MAIN_PROFILE, JEE_MAIN_SCOPE_LABEL, printedFormat, printedSizeRange, sizeBoundaryWarning,
} from '../modelB/jeeMainProfile';
import {
  isJeeSessionOne, jeeConditionPrompts, jeeFormatFeedback, jeePortalProgressKey, JEE_NOT_SURE,
} from '../modelB/jeeSessionOne';
import {
  buildReadyZip, confirmationKey, evaluateChecklist, validateDocument,
  type MachineResults, type RuleResult,
} from '../modelB/policy';
import { downloadBlob } from '../processing/image';
import { JEE_MAIN_REQUIREMENTS_PATH } from './JeeMainRequirements';

/**
 * "Prepare & Download" workspace for JEE Main 2027 Session 1 — the design
 * approved by the owner on 2026-12-06: one page for the exam, one card per
 * required document, the existing tool opened pre-set to the document's
 * published spec, status from the shared validation engine, and one
 * Download All (ZIP) button that stays disabled until every required card
 * is Ready.
 *
 * File sizes (owner decision, 2026-12-06 — Option B): the size ranges
 * printed in the official bulletin are enforced by the shared policy engine
 * (see modelB/jeeMainProfile.ts), so a card can become fully Ready and
 * Download All unlocks when every required card is Ready. The one open
 * caveat — NTA does not define whether 1 kB is 1,000 or 1,024 bytes — is
 * shown on a card as a boundary warning when a file sits in the narrow band
 * where the two readings disagree.
 */

type Files = Record<string, File>;
type Validations = Record<string, MachineResults>;
type Confirmations = Record<string, boolean>;
type Answers = Record<string, Answer>;

const TOOL_FOR: Partial<Record<DocumentRule['preparationMethod'], { href: string; label: string }>> = {
  PHOTO: { href: '/tools/photo', label: 'Photo Maker' },
  SIGNATURE: { href: '/tools/signature', label: 'Signature Maker' },
  EXTERNAL_FILE: { href: '/tools/pdf', label: 'PDF Tools' },
};

/** Parse the printed range (e.g. "10–200 kB") into the numbers the image tool form uses. */
function printedRangeNumbers(rule: DocumentRule): { minKb: number; maxKb: number } | null {
  const text = printedSizeRange(rule);
  if (!text) return null;
  const match = /^(\d+)\s*[–-]\s*(\d+)\s*kB$/i.exec(text.trim());
  return match ? { minKb: Number(match[1]), maxKb: Number(match[2]) } : null;
}

function toolHref(rule: DocumentRule): { href: string; label: string } | null {
  const tool = TOOL_FOR[rule.preparationMethod];
  if (!tool) return null;
  if (rule.preparationMethod === 'PHOTO' || rule.preparationMethod === 'SIGNATURE') {
    const range = printedRangeNumbers(rule);
    if (range) {
      return {
        href: `${tool.href}?preset=jee-main-2027-session-1&minKb=${range.minKb}&maxKb=${range.maxKb}`,
        label: tool.label,
      };
    }
  }
  return tool;
}

function statusText(rule: DocumentRule, row: RuleResult | undefined, file: File | undefined): string {
  if (row?.applicability === 'NOT_APPLICABLE') return 'Does not apply to you — nothing to prepare.';
  if (row?.applicability === 'UNANSWERED') return 'Answer the question above first.';
  if (rule.fulfillment === 'OFFICIAL_PORTAL') return 'Complete this step on the official NTA portal.';
  if (!file) return 'Not started yet.';
  if (row?.status === 'NEEDS_CHANGES') return 'Needs changes — see the check result below.';
  if (row?.status === 'PASS' || row?.status === 'CONFIRMED') return 'Ready.';
  if (row?.status === 'AWAITING_CONFIRMATION') {
    return 'Format checked. Tick the confirmation below to finish this document.';
  }
  return 'We could not finish checking this file. Compare it with the official instructions before applying.';
}

export default function JeeMainWorkspace() {
  const profile = JEE_MAIN_PROFILE;
  const [answers, setAnswers] = useState<Answers>({});
  const [files, setFiles] = useState<Files>({});
  const [validations, setValidations] = useState<Validations>({});
  const [confirmations, setConfirmations] = useState<Confirmations>({});
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState('');

  const readiness = evaluateChecklist(profile.rules, answers, files, validations, confirmations);
  const rowFor = (key: string) => readiness.rows.find((row) => row.documentKey === key);

  const questions = [...new Set(
    profile.rules.map((rule) => rule.condition?.questionKey).filter((key): key is string => !!key),
  )];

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

  async function downloadAll() {
    if (!readiness.ready) return;
    try {
      const zip = await buildReadyZip(readiness);
      downloadBlob(zip, 'jee-main-2027-session-1-documents.zip');
    } catch {
      setNote('The ZIP could not be created. Download each file individually instead.');
    }
  }

  function downloadOne(rule: DocumentRule) {
    const file = files[rule.documentKey];
    if (!file) return;
    const extension = /\.([a-z0-9]{1,8})$/i.exec(file.name)?.[0] ?? '';
    downloadBlob(file, `${rule.documentKey}${extension.toLowerCase()}`);
  }

  return (
    <section className="space-y-4 pb-24">
      <Link className="text-primary underline" to={JEE_MAIN_REQUIREMENTS_PATH}>
        Back to JEE Main requirements
      </Link>
      <h1 className="type-h1">Prepare your JEE Main documents</h1>
      <p className="font-semibold">{JEE_MAIN_SCOPE_LABEL}</p>
      <p className="text-sm text-secondary">
        One card per document. Your files stay in this browser tab only — nothing is uploaded.
        Download your finished files before closing the tab.
      </p>

      {questions.map((key) => (
        <label key={key} className="card block">
          {jeeConditionPrompts[key] ?? 'Does this apply to you?'}
          <select
            className="input mt-1 block"
            value={answers[key] === undefined ? '' : answers[key] === JEE_NOT_SURE ? 'not-sure' : answers[key] === true ? 'yes' : 'no'}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setAnswers((current) => {
                const next = { ...current };
                if (!value) delete next[key];
                else next[key] = value === 'not-sure' ? JEE_NOT_SURE : value === 'yes';
                return next;
              });
              // Changing applicability invalidates progress tied to the affected rules.
              setConfirmations((current) => {
                const next = { ...current };
                for (const rule of profile.rules.filter((r) => r.condition?.questionKey === key)) {
                  delete next[jeePortalProgressKey(rule.documentKey)];
                  for (const check of rule.checks) delete next[confirmationKey(rule.documentKey, check.checkKey)];
                }
                return next;
              });
            }}
          >
            <option value="">Not answered</option>
            <option value="yes">Applies</option>
            <option value="no">Doesn&apos;t apply</option>
            <option value="not-sure">Not sure</option>
          </select>
        </label>
      ))}

      {profile.rules.map((rule) => {
        const row = rowFor(rule.documentKey);
        const file = files[rule.documentKey];
        const portal = rule.fulfillment === 'OFFICIAL_PORTAL';
        const hidden = row?.applicability === 'NOT_APPLICABLE';
        const tool = portal ? null : toolHref(rule);
        const progressKey = jeePortalProgressKey(rule.documentKey);
        return (
          <article className="card space-y-2" key={rule.documentKey}>
            <h2 className="type-h4">{rule.label}</h2>
            <p className="text-sm font-semibold">
              {rule.requiredness === 'CONDITIONAL' ? 'Only if it applies to you' : 'Required'}
            </p>
            {!portal && (
              <p className="text-sm">
                Format: {printedFormat(rule) ?? 'as published'} · Size:{' '}
                {printedSizeRange(rule) ?? 'as published'} (as printed in the official
                bulletin — your file is checked against this range)
              </p>
            )}
            {rule.instructions && <p className="text-sm">{rule.instructions}</p>}
            <p className="font-semibold" role="status">{statusText(rule, row, file)}</p>

            {portal ? (
              <>
                <p className="text-sm">
                  Complete this step on{' '}
                  <a className="text-primary underline" href="https://jeemain.nta.nic.in/" target="_blank" rel="noopener noreferrer">
                    the official NTA portal
                  </a>
                  . No file is prepared or checked here.
                </p>
                {!hidden && row?.applicability !== 'UNANSWERED' && (
                  <label className="flex gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={!!confirmations[progressKey]}
                      onChange={(event) => setConfirmations((current) => ({
                        ...current, [progressKey]: event.currentTarget.checked,
                      }))}
                    />
                    Mark done on the NTA portal (self-reported, not verified here)
                  </label>
                )}
              </>
            ) : !hidden && row?.applicability !== 'UNANSWERED' && (
              <div className="space-y-2">
                {tool && (
                  <p>
                    <Link to={tool.href} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                      Make this document — open {tool.label}
                    </Link>
                    <span className="mt-1 block text-xs text-secondary">
                      The tool opens in a new tab with the published size range already filled in.
                      Download its output, then choose that file below.
                    </span>
                  </p>
                )}
                <label className="block text-sm font-semibold">
                  Choose your finished {rule.label}
                  <input className="input mt-1 block" type="file" onChange={(event) => chooseFile(rule, event)} />
                </label>
                {file && <p className="text-sm">{jeeFormatFeedback(rule, file, validations[rule.documentKey])}</p>}
                {file && sizeBoundaryWarning(rule, file.size) && (
                  <p className="rounded border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-text" role="note">
                    {sizeBoundaryWarning(rule, file.size)}
                  </p>
                )}
                {file && row?.status === 'NEEDS_CHANGES' && (
                  <p className="text-sm">Choose a readable {printedFormat(rule) ?? ''} file, then check again.</p>
                )}
                {rule.checks.filter((check) => check.kind === 'APPLICANT_CONFIRMATION').map((check) => {
                  const key = confirmationKey(rule.documentKey, check.checkKey);
                  return (
                    <label key={check.checkKey} className="flex gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={!!confirmations[key]}
                        disabled={!file}
                        onChange={(event) => setConfirmations((current) => ({
                          ...current, [key]: event.currentTarget.checked,
                        }))}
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
          </article>
        );
      })}

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-surface px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex w-full max-w-content flex-wrap items-center gap-3">
          <button type="button" className="btn-secondary" disabled={checking} onClick={() => void validateAll()}>
            {checking ? 'Checking…' : 'Check all files'}
          </button>
          <button type="button" className="btn-primary" disabled={!readiness.ready} onClick={() => void downloadAll()}>
            Download All (ZIP)
          </button>
          {!readiness.ready && (
            <p className="text-sm" role="status">
              Download All unlocks when every required document above is Ready. Until then,
              each finished file can be downloaded from its own card.
            </p>
          )}
          {note && <p role="alert" className="text-sm">{note}</p>}
        </div>
      </div>
      <p className="text-xs text-secondary">
        {isJeeSessionOne(profile.scope)
          ? 'Checks on this page test file format, readability and size against the ranges printed in the official bulletin, counting 1 kB as 1,000 bytes. NTA does not define the byte count, so a file very close to a limit carries a warning above. A checked file is not a guarantee of acceptance by NTA.'
          : ''}
      </p>
    </section>
  );
}
