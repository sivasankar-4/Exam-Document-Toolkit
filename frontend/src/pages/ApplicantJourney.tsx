import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  checkPinnedStatus, getActiveProfile, getCategories, getExams, getRequirements, ModelBApiError,
  type ActiveProfile, type Category, type Exam, type Pin, type Scope,
} from '../modelB/api';
import {
  confirmationKey, downloadReadyZip, evaluateChecklist, OTHER_CONDITION_ANSWER, validateDocument,
  downloadMimeFor,
} from '../modelB/policy';
import { isJeeSessionOne, jeeConditionPrompts, jeeFormatFeedback, jeePortalProgressKey, JEE_NOT_SURE } from '../modelB/jeeSessionOne';
import { downloadBlob } from '../processing/image';
import { adoptChecklist, copyApplicantRecord, newApplicantSession, useApplicantSessions, type ApplicantSession } from './ApplicantSession';

type Availability = Exam['availability'];
type Status = Awaited<ReturnType<typeof checkPinnedStatus>>;
type ProfileRule = ActiveProfile['rules'][number];
const EXAMS = '/exams';

export const availabilityLabel = (value: Availability) => ({
  VERIFIED_SUPPORTED: 'Requirements verified and supported',
  NOT_YET_VERIFIED: 'Requirements not yet verified',
  NOT_SUPPORTED: 'Exam not yet supported',
}[value]);
export const categoryPath = (slug: string) => `${EXAMS}/category/${encodeURIComponent(slug)}`;
export const documentsPath = (slug: string) => `${EXAMS}/${encodeURIComponent(slug)}/requirements`;

function useResource<T>(key: string, loader: (key: string) => Promise<T>) {
  type Response = { key: string; data?: T; error?: unknown };
  const [result, setResult] = useState<Response>();
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let expired = false;
    setResult(undefined);
    void loader(key).then(
      (data) => { if (!expired) setResult({key, data}); },
      (error: unknown) => { if (!expired) setResult({key, error}); },
    );
    return () => { expired = true; };
  }, [key, loader, retry]);
  return { data: result?.key === key ? result.data : undefined, error: result?.key === key ? result.error : undefined,
    retry: () => setRetry((n) => n + 1) };
}

function LoadState({ error, retry }: { error: unknown; retry: () => void }) {
  if (!error) return <p role="status">Loading exam requirements…</p>;
  if (error instanceof ModelBApiError && error.status === 404) {
    return <p role="status">Exam or category not supported here. Check official instructions, or use the independent tools.</p>;
  }
  return <div className="card" role="alert"><p>The requirements catalogue is unavailable. No checklist could be confirmed.</p>
    <button type="button" className="btn-secondary mt-3" onClick={retry}>Try again</button></div>;
}

export function CategoryChoices({ categories }: { categories: Category[] }) {
  return <ul className="grid gap-3 sm:grid-cols-3">{categories.map((category) =>
    <li key={category.slug}><Link className="card block font-semibold text-navy hover:border-primary" to={categoryPath(category.slug)}>
      {category.label}
    </Link></li>)}</ul>;
}

export function ExamChoices({ exams }: { exams: Exam[] }) {
  if (exams.length === 0) return <p className="card">No exams in this category are supported yet. This does not mean no documents are required. Check the official instructions.</p>;
  return <ul className="grid gap-3 sm:grid-cols-2">{exams.map((exam) =>
    <li key={exam.slug} className="card">
      <Link className="font-semibold text-primary underline" to={documentsPath(exam.slug)}>{exam.displayName}</Link>
      <p className="mt-1 text-sm text-secondary">{availabilityLabel(exam.availability)}</p>
    </li>)}</ul>;
}

export function ApplicantCategories() {
  const { data, error, retry } = useResource('', getCategories);
  return <section className="space-y-4">
    <h1 className="type-h1">Select an examination category</h1>
    <p className="text-secondary">Choose a category to see which exam checklists are available. Not every exam is supported.</p>
    {data ? <CategoryChoices categories={data} /> : <LoadState error={error} retry={retry} />}
    <div className="text-sm"><Link className="text-primary underline" to="/tools">Independent document tools</Link></div>
  </section>;
}

export function ApplicantExams() {
  const { categorySlug = '' } = useParams();
  const { data, error, retry } = useResource(categorySlug, getExams);
  const { data: categories } = useResource('', getCategories);
  const category = categories?.find((item) => item.slug === categorySlug);
  return <section className="space-y-4">
    <Link className="text-primary underline" to={EXAMS}>All exam categories</Link>
    <h1 className="type-h1">{category?.label ?? 'Select an examination'}</h1>
    {data ? <ExamChoices exams={data} /> : <LoadState error={error} retry={retry} />}
    <Link className="text-primary underline" to="/tools">Independent document tools</Link>
  </section>;
}

export function sameScope(a: Scope, b: Scope) {
  return a.examSlug === b.examSlug && a.cycleKey === b.cycleKey && a.sessionKey === b.sessionKey && a.stageKey === b.stageKey;
}
const scopeLabel = (scope: Scope) => `${scope.cycleKey} / ${scope.sessionKey} / ${scope.stageKey}`;

export function ApplicantRequirements() {
  const { examSlug = '' } = useParams();
  const [query, setQuery] = useSearchParams();
  const selected = query.get('profile');
  const pendingSession = useApplicantSessions();
  const current = selected ? pendingSession.sessions[selected] : undefined;
  const session = current?.profile.scope.examSlug === examSlug ? current : undefined;
  const { data, error, retry } = useResource(examSlug, getRequirements);
  const [selectionMessage, setSelectionMessage] = useState('');
  const [opening, setOpening] = useState(false);
  const request = useRef(0);

  useEffect(() => {
    request.current += 1;
    setSelectionMessage('');
    setOpening(false);
    return () => { request.current += 1; };
  }, [examSlug]);

  async function open(candidate: Pin) {
    const id = ++request.current;
    const existing = pendingSession.read(candidate.profileId);
    if (existing && sameScope(existing.profile.scope, candidate.scope)) {
      setQuery({profile: candidate.profileId});
      return;
    }
    setOpening(true);
    setSelectionMessage('');
    try {
      const exact = await getActiveProfile(candidate.profileId);
      if (request.current !== id) return;
      if (exact.profileId !== candidate.profileId || exact.versionId !== candidate.versionId ||
          exact.scope.examSlug !== examSlug || !sameScope(exact.scope, candidate.scope) || exact.rules.length === 0) {
        setSelectionMessage('The checklist changed or could not be confirmed. Refresh the available scopes and choose again.');
        return;
      }
      pendingSession.update(exact.profileId, (stored) => stored ?? newApplicantSession(exact));
      setQuery({profile: exact.profileId});
    } catch {
      if (request.current === id) setSelectionMessage('Could not open this checklist. Refresh the available scopes and try again.');
    } finally {
      if (request.current === id) setOpening(false);
    }
  }

  const remembered = Object.values(pendingSession.sessions).filter((entry) => entry.profile.scope.examSlug === examSlug);
  return <section className="space-y-4">
    <Link className="text-primary underline" to={EXAMS}>All exam categories</Link>
    <h1 className="type-h1">{data?.displayName ?? 'Required documents'}</h1>
    {!session && <>
      {data ? <>
        <p className="font-semibold">{availabilityLabel(data.availability)}</p>
        {data.availability === 'VERIFIED_SUPPORTED' && data.scopes.length > 0 ?
          <ul className="space-y-2">{data.scopes.map((candidate) =>
            <li key={candidate.profileId}><button type="button" className="btn-secondary" disabled={opening} onClick={() => void open(candidate)}>
              Open checklist: {scopeLabel(candidate.scope)}
            </button></li>)}</ul> : <p className="card">There is no active, verified checklist to prepare against here. This does not mean no documents are required. Check official instructions.</p>}
      </> : <LoadState error={error} retry={retry} />}
      {selectionMessage && <p role="alert">{selectionMessage} <button type="button" className="btn-secondary" onClick={retry}>Refresh scopes</button></p>}
      {remembered.length > 0 && <><h2 className="type-h3">Preparation in this tab</h2>
        {remembered.map((entry) => <button type="button" key={entry.profile.profileId} className="btn-secondary"
          onClick={() => setQuery({profile: entry.profile.profileId})}>Resume checklist: {scopeLabel(entry.profile.scope)}</button>)}
      </>}
    </>}
    {session && <><button type="button" className="btn-secondary" onClick={() => { setQuery({}); retry(); }}>Choose another checklist</button>
      <PinnedChecklist key={`${session.profile.profileId}:${session.profile.versionId}`} session={session} /></>}
    <p><Link className="text-primary underline" to="/tools">Independent document tools</Link></p>
  </section>;
}

const TOOL: Record<string, {href: string; label: string}> = {
  PHOTO: {href: '/tools/photo', label: 'Photo Resizer'}, SIGNATURE: {href: '/tools/signature', label: 'Signature Resizer'},
  THUMB_IMPRESSION: {href: '/tools/thumb', label: 'Thumb Impression Resizer'}, DECLARATION: {href: '/tools/declaration', label: 'Declaration Resizer'},
  PDF: {href: '/tools/pdf', label: 'PDF Tools'}, COMPRESSION: {href: '/tools/custom', label: 'Set Image Size Yourself'},
  CUSTOM_SPEC: {href: '/tools/custom', label: 'Set Image Size Yourself'},
};

const OUTCOME: Record<string, string> = {
  PASS: 'Pass (technical check)', CONFIRMED: 'Applicant confirmed',
  NEEDS_CHANGES: 'Needs changes', CHECK_OFFICIAL_INSTRUCTIONS: 'Check official instructions',
  AWAITING_CONFIRMATION: 'Applicant confirmation needed', NOT_APPLICABLE: 'Not applicable',
};
function formatTime(value: string | null) {
  return value ? new Date(value).toLocaleString() : '';
}

export function PinnedChecklist({ session }: { session: ApplicantSession }) {
  const { profile } = session;
  const jeePreparationOnly = isJeeSessionOne(profile.scope);
  const { read, update } = useApplicantSessions();
  const [status, setStatus] = useState<Status | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkingFiles, setCheckingFiles] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [adopting, setAdopting] = useState(false);
  const [note, setNote] = useState('');
  const sequence = useRef(0);
  const exportInFlight = useRef(false);
  const present = useRef(true);
  const { profileId } = profile;
  const refresh = useCallback(async () => {
    if (exportInFlight.current) return;
    const id = ++sequence.current;
    setChecking(true);
    try {
      const result = await checkPinnedStatus(profile);
      if (id === sequence.current && present.current) setStatus(result);
    } catch {
      if (id === sequence.current && present.current) setStatus(null);
    } finally {
      if (id === sequence.current && present.current) setChecking(false);
    }
  }, [profile]);

  useEffect(() => {
    present.current = true;
    void refresh();
    const focus = () => { void refresh(); };
    window.addEventListener('focus', focus);
    const timer = window.setInterval(focus, 30_000);
    return () => {
      present.current = false;
      sequence.current += 1;
      window.removeEventListener('focus', focus);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const readiness = evaluateChecklist(profile.rules, session.answers, session.files, session.validations, session.confirmations);

  function mutate(change: (entry: ApplicantSession) => ApplicantSession) {
    update(profileId, (entry) => entry && entry.profile.versionId === profile.versionId ? change(entry) : entry ?? session);
  }

  async function validateLocal() {
    const captured = read(profileId);
    if (!captured || captured.profile.versionId !== profile.versionId || checkingFiles) return;
    setCheckingFiles(true);
    setNote('');
    try {
      const checked: [string, Awaited<ReturnType<typeof validateDocument>>][] = [];
      for (const rule of profile.rules) {
        const file = captured.files[rule.documentKey];
        if (file && rule.fulfillment !== 'OFFICIAL_PORTAL') checked.push([rule.documentKey, await validateDocument(rule, file)]);
      }
      mutate((entry) => {
        const validations = copyApplicantRecord(entry.validations);
        for (const [key, result] of checked) {
          if (entry.files[key] === captured.files[key]) validations[key] = result;
        }
        return {...entry, validations};
      });
    } catch { setNote('Could not validate one of the files. Check the file and try again.'); }
    finally { setCheckingFiles(false); }
  }

  async function adopt() {
    if (status?.status !== 'REPLACED' || !status.currentActiveVersionId || adopting) return;
    setAdopting(true);
    setNote('');
    try {
      const replacement = await getActiveProfile(profileId);
      if (!present.current) return;
      if (replacement.profileId !== profileId || replacement.versionId !== status.currentActiveVersionId ||
          !sameScope(replacement.scope, profile.scope) || replacement.rules.length === 0) {
        setNote('The replacement changed again or could not be confirmed. Check status before adopting it.');
        void refresh();
        return;
      }
      mutate((entry) => adoptChecklist(entry, replacement));
    } catch { if (present.current) setNote('Could not load the replacement. Your local files are still here.'); }
    finally { if (present.current) setAdopting(false); }
  }

  async function exportZip() {
    const captured = read(profileId);
    if (jeePreparationOnly || !captured || captured !== session || !readiness.ready || exportInFlight.current) return;
    exportInFlight.current = true;
    sequence.current += 1;
    setChecking(false);
    setExporting(true);
    setNote('');
    const stillCurrent = () => present.current && read(profileId) === captured;
    try {
      const result = await downloadReadyZip(profile, readiness, undefined, stillCurrent);
      if (present.current) setStatus(result);
      if (present.current && !stillCurrent()) setNote('Preparation changed during export. Validate again and retry.');
    } catch {
      if (present.current) {
        setStatus(null);
        setNote('The ZIP could not be downloaded. Your local files have not changed.');
      }
    } finally {
      exportInFlight.current = false;
      if (present.current) setExporting(false);
    }
  }

  function chooseFile(rule: ProfileRule, event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || rule.fulfillment === 'OFFICIAL_PORTAL') return;
    mutate((entry) => {
      const validations = copyApplicantRecord(entry.validations);
      const confirmations = copyApplicantRecord(entry.confirmations);
      delete validations[rule.documentKey];
      for (const check of rule.checks) delete confirmations[confirmationKey(rule.documentKey, check.checkKey)];
      return {...entry, files: copyApplicantRecord({...entry.files, [rule.documentKey]: file}), validations, confirmations};
    });
  }

  const questions = new Map<string, (boolean | string)[]>();
  for (const {condition} of profile.rules) {
    if (!condition) continue;
    const values = questions.get(condition.questionKey) ?? [];
    if (!values.includes(condition.value)) questions.set(condition.questionKey, [...values, condition.value]);
  }
  const removed = Object.entries(session.files).filter(([key]) => !profile.rules.some((r) => r.documentKey === key && r.fulfillment !== 'OFFICIAL_PORTAL'));
  const currentStatus = checking || exporting ? null : status?.status;
  return <div className="space-y-4">
    <header className="card space-y-2">
      <h2 className="type-h3">Prepare required documents</h2>
      <p>Cycle / session / stage: <strong>{scopeLabel(profile.scope)}</strong></p>
      <p className="text-sm text-secondary">Pinned checklist version {profile.versionId}. Files are kept in this tab only. Download a copy before closing or refreshing it.</p>
      <div role="status">
        {checking || exporting ? 'Checking current checklist status…' :
          currentStatus === 'ACTIVE_UNCHANGED' ? `Confirmed active at ${formatTime(status?.checkedAt ?? null)}.` :
          currentStatus === 'REPLACED' ? 'A newer checklist is active. Review it and revalidate.' :
          currentStatus === 'WITHDRAWN' ? 'No checklist for this scope is currently active. Check official instructions.' :
          'Checklist status could not be confirmed. Your local files are still here.'}
      </div>
      <div className="flex flex-wrap gap-2"><button type="button" className="btn-secondary" onClick={() => void refresh()} disabled={checking || exporting}>Check status</button>
        {currentStatus === 'REPLACED' && <button type="button" className="btn-secondary" onClick={() => void adopt()} disabled={adopting}>Adopt replacement checklist</button>}</div>
    </header>
    <p className="text-sm text-secondary">Open a preparation tool in a separate tab, download its output, then choose that file below. Technical checks do not guarantee official acceptance.</p>
    {[...questions].map(([key, values]) => {
      const hasBoolean = values.some((value) => typeof value === 'boolean');
      const options = hasBoolean ? [true, false, ...values.filter((value) => typeof value === 'string')] : values;
      const current = session.answers[key];
      const index = options.findIndex((option) => option === current);
      const jeePrompt = jeePreparationOnly && hasBoolean && Object.prototype.hasOwnProperty.call(jeeConditionPrompts, key)
        ? jeeConditionPrompts[key] : '';
      return <label key={key} className="card block">{jeePrompt || 'Conditional requirement: ' + key}
        <select className="input mt-1 block" value={current === undefined ? '' : current === JEE_NOT_SURE && jeePrompt ? 'not-sure' : index < 0 ? 'other' : String(index)}
          onChange={(event) => {
            const selected = event.currentTarget.value;
            mutate((entry) => {
              const answers = copyApplicantRecord(entry.answers);
              if (!selected) delete answers[key];
              else answers[key] = selected === 'not-sure' && jeePrompt ? JEE_NOT_SURE
                : selected === 'other' ? OTHER_CONDITION_ANSWER : options[Number(selected)];
              if (!jeePrompt || answers[key] === entry.answers[key]) return {...entry, answers};
              const confirmations = copyApplicantRecord(entry.confirmations);
              const validations = copyApplicantRecord(entry.validations);
              for (const rule of profile.rules.filter((rule) => rule.condition?.questionKey === key)) {
                delete confirmations[jeePortalProgressKey(rule.documentKey)];
                delete validations[rule.documentKey];
                for (const check of rule.checks) delete confirmations[confirmationKey(rule.documentKey, check.checkKey)];
              }
              return {...entry, answers, confirmations, validations};
            });
          }}>
          <option value="">Not answered</option>
          {options.map((option, i) => <option key={String(option)} value={String(i)}>{typeof option === 'boolean' ? option ? (jeePrompt ? 'Applies' : 'Yes') : (jeePrompt ? 'Doesn’t apply' : 'No') : option}</option>)}
          {jeePrompt && <option value="not-sure">Not sure</option>}
          {!hasBoolean && <option value="other">None of these</option>}
        </select>
      </label>;
    })}
    {profile.rules.map((rule) => {
      const row = readiness.rows.find((result) => result.documentKey === rule.documentKey);
      const file = session.files[rule.documentKey];
      const portal = rule.fulfillment === 'OFFICIAL_PORTAL';
      const tool = TOOL[rule.preparationMethod ?? ''];
      const notApplicable = row?.applicability === 'NOT_APPLICABLE';
      const unanswered = row?.applicability === 'UNANSWERED';
      const progressKey = jeePortalProgressKey(rule.documentKey);
      const evidence = jeePreparationOnly
        ? profile.sources.filter((source) => rule.checks.some((check) => check.evidenceKeys.includes(source.key))) : [];
      return <article className="card space-y-2" key={rule.documentKey}>
        <h3 className="type-h4">{rule.label}</h3>
        <p className="text-sm">{rule.requiredness === 'CONDITIONAL' ? 'Conditional' : rule.requiredness === 'REQUIRED' ? 'Required' : 'Optional'}
          {row?.applicability === 'UNANSWERED' ? ' • Answer the condition before validation' : ''}</p>
        {rule.instructions && <p>{rule.instructions}</p>}
        {portal ? <p>Official portal only. Complete this step on {jeePreparationOnly ? <a className="text-primary underline" href="https://jeemain.nta.nic.in/" target="_blank" rel="noopener noreferrer">the official NTA portal</a> : 'the official portal'}; no file is prepared or validated here.</p> :
          !notApplicable && (!jeePreparationOnly || !unanswered) && <div className="space-y-2">
            {tool && <Link to={tool.href} target="_blank" rel="noopener noreferrer" className="text-primary underline">Open {tool.label} (new tab)</Link>}
            {!tool && <p>Prepare this file separately following the official instructions.</p>}
            <label className="block text-sm font-semibold">Choose local file for {rule.label}
              <input className="input mt-1 block" type="file" onChange={(event) => chooseFile(rule, event)} />
            </label>
          </div>}
        {jeePreparationOnly && portal && !notApplicable && !unanswered &&
          <label className="flex gap-2"><input type="checkbox" checked={!!session.confirmations[progressKey]}
            onChange={(event) => {
              const checked = event.currentTarget.checked;
              mutate((entry) => ({...entry, confirmations: copyApplicantRecord({...entry.confirmations, [progressKey]: checked})}));
            }} />Mark done on the NTA portal (self-reported, not verified by the Toolkit)</label>}
        {jeePreparationOnly && !portal && !notApplicable && !unanswered &&
          <p>{jeeFormatFeedback(rule, file, session.validations[rule.documentKey])}</p>}
        {!portal && file && <div><p className="text-sm">Kept in this tab: {file.name}</p>
          <button type="button" className="btn-secondary" onClick={() => void ordinaryDownload(file, rule.documentKey)}>Download ordinary copy of {rule.label}</button></div>}
        <p className="font-semibold">{OUTCOME[row?.status ?? 'CHECK_OFFICIAL_INSTRUCTIONS']}</p>
        {row?.mandatoryReady && row.status !== 'PASS' && row.status !== 'CONFIRMED' &&
          <p className="text-sm">Mandatory checks are met. The outstanding preferred checks still need attention.</p>}
        {rule.checks.length > 0 && <ul className="space-y-2 text-sm">{rule.checks.map((check) => {
          const key = confirmationKey(rule.documentKey, check.checkKey);
          const outcome = row?.checks.find((result) => result.checkKey === check.checkKey)?.outcome;
          return <li key={check.checkKey}>
            <p>{check.sourceValueText || check.field.replace(/_/g, ' ').toLowerCase()} ({check.enforcement.toLowerCase()})
              {outcome && !(jeePreparationOnly && check.field === 'FORMAT') ? `: ${OUTCOME[outcome]}` : ''}</p>
            {jeePreparationOnly && check.kind === 'UNRESOLVED' && check.field === 'FILE_BYTES' && !notApplicable &&
              <p>Published range only. Exact file-size limits cannot be verified by the Toolkit.</p>}
            {!portal && !notApplicable && row?.applicability !== 'UNANSWERED' && check.kind === 'APPLICANT_CONFIRMATION' &&
              <label className="flex gap-2"><input type="checkbox" checked={!!session.confirmations[key]} onChange={(event) => {
                const checked = event.currentTarget.checked;
                mutate((entry) => ({...entry, confirmations: copyApplicantRecord({...entry.confirmations, [key]: checked})}));
              }} />I confirm: {typeof check.value === 'string' ? check.value : check.sourceValueText || check.checkKey}</label>}
          </li>;
        })}</ul>}
        {evidence.length > 0 && <ul className="space-y-1 text-sm">{evidence.map((source) => <li key={source.key}>
          {safePublicUrl(source.url) ? <a className="text-primary underline" href={source.url} target="_blank" rel="noopener noreferrer">
            {source.title}: {source.locator}</a> : source.title}
        </li>)}</ul>}
      </article>;
    })}
    {removed.length > 0 && <aside className="card"><h3 className="type-h4">Files kept from your previous checklist</h3>
      {removed.map(([key, file]) => <p key={key}><button type="button" className="btn-secondary" onClick={() => void ordinaryDownload(file, key)}>Download ordinary copy of {file.name}</button></p>)}
    </aside>}
    {profile.sources.length > 0 && <section className="card"><h3 className="type-h4">Official source references</h3>
      <ul>{profile.sources.map((source) => <li key={source.key}>
        {safePublicUrl(source.url) ? <a className="text-primary underline" href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a> : source.title}
        {source.locator ? ` • ${source.locator}` : ''}{source.editionOrCorrigendum ? ` • ${source.editionOrCorrigendum}` : ''}
      </li>)}</ul></section>}
    {profile.limitations.length > 0 && <section className="card"><h3 className="type-h4">Check official instructions</h3>
      <ul>{profile.limitations.map((entry) => <li key={entry.issueKey}>{entry.publicExplanation}</li>)}</ul></section>}
    <section className="card space-y-2">
      <h3 className="type-h4">Validate and download</h3>
      <button type="button" className="btn-secondary" disabled={checkingFiles || exporting} onClick={() => void validateLocal()}>Validate files</button>
      <p className="text-sm">Ordinary copies are not represented as ready or validated.</p>
      {jeePreparationOnly && <p role="status">Ready ZIP unavailable: the exact NTA file-size limits are unresolved. Download ordinary copies individually.</p>}
      {!jeePreparationOnly && !readiness.ready && <p role="status">Full ZIP is unavailable until the required steps are resolved and files are validated.</p>}
      {!jeePreparationOnly && readiness.ready && currentStatus !== 'ACTIVE_UNCHANGED' && <p role="status">Full ZIP is unavailable until the active checklist is confirmed.</p>}
      <button type="button" className="btn-primary" disabled={jeePreparationOnly || !readiness.ready || currentStatus !== 'ACTIVE_UNCHANGED' || checkingFiles || exporting}
        onClick={() => void exportZip()}>Check status and download ZIP</button>
      {note && <p role="alert">{note}</p>}
    </section>
  </div>;
}

async function ordinaryDownload(file: File, key: string) {
  const base = key.replace(/[^a-z0-9-]/gi, '-').slice(0, 70) || 'file';
  // Extension from the detected format, never the original filename.
  const mime = await downloadMimeFor(file);
  const ext = mime === 'image/jpeg' ? '.jpg' : mime === 'image/png' ? '.png' : mime === 'application/pdf' ? '.pdf' : '';
  downloadBlob(file, `ordinary-${base}${ext}`);
}
function safePublicUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}
