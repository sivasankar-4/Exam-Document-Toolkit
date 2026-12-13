import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  draftDaysRemaining, draftExpiryDate, draftStore, formatDraftDate,
  isDraftExpiringSoon, listDrafts, storageErrorMessage,
  type DraftStore, type ExamDraft,
} from '../drafts/drafts';
import { confirmationKey, evaluateChecklist } from '../modelB/policy';
import { EXAM_PROFILE_ENTRIES } from '../modelB/profiles';

/**
 * My Drafts (owner directions, 2026-12-08): one card per saved exam
 * draft, stored only in this browser (IndexedDB — see drafts/drafts.ts).
 * A card shows the exam and its file progress, when it was saved and when it
 * expires, and offers Resume and
 * Delete. Drafts expire 30 days after saving; expired ones are removed
 * when this page loads. The limitations of browser-only storage are
 * stated on the page in short lines — not hidden.
 */

/**
 * Draft progress with the SAME definition as the exam page's
 * "{done} of {total} checklist items ready": every checklist item that
 * applies (unanswered conditional items included, not-applicable ones
 * excluded) counts in the total; an item is done when its file is in the
 * draft with its confirmations ticked, or its portal step is marked done.
 * Validation results are not stored in a draft, so a restored file is
 * re-checked on the exam page — this count reflects the saved state.
 * Returns null when the exam profile is unknown.
 */
export function draftChecklistProgress(draft: ExamDraft): { done: number; total: number } | null {
  const entry = EXAM_PROFILE_ENTRIES.find((candidate) => candidate.slug === draft.slug);
  if (!entry) return null;
  const files = Object.fromEntries(
    Object.entries(draft.files).map(([key, file]) => [key, file.blob]),
  );
  const readiness = evaluateChecklist(
    entry.profile.rules, draft.answers ?? {}, files, {}, draft.confirmations,
  );
  const counted = readiness.rows.filter((row) => row.applicability !== 'NOT_APPLICABLE');
  const done = counted.filter((row) => {
    const rule = entry.profile.rules.find((candidate) => candidate.documentKey === row.documentKey);
    if (!rule) return false;
    if (rule.fulfillment === 'OFFICIAL_PORTAL') {
      return draft.confirmations[entry.portalProgressKey(row.documentKey)] === true;
    }
    if (!draft.files[row.documentKey]) return false;
    return rule.checks
      .filter((check) => check.kind === 'APPLICANT_CONFIRMATION')
      .every((check) => draft.confirmations[confirmationKey(row.documentKey, check.checkKey)] === true);
  }).length;
  return { done, total: counted.length };
}

const LIMITATION_LINES = [
  'Drafts live only in this browser, on this device.',
  'Clearing your browser data deletes them.',
  'Private browsing may not keep them.',
  'Storage space varies by browser and device.',
  'Drafts do not sync to other devices.',
  'Drafts expire after 30 days and are removed the next time you open My Drafts or that exam page.',
  'Nothing is uploaded to a server.',
];

export function DraftCard({
  draft, now, onDelete, registerDeleteButton,
}: {
  draft: ExamDraft;
  now: number;
  onDelete: (slug: string) => void;
  registerDeleteButton?: (slug: string, button: HTMLButtonElement | null) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [restoreDeleteFocus, setRestoreDeleteFocus] = useState(false);
  const deleteButtonRef = useRef<HTMLButtonElement | null>(null);
  const keepButtonRef = useRef<HTMLButtonElement | null>(null);
  const confirmationId = useId();
  const checklist = draftChecklistProgress(draft);
  const progress = checklist
    ?? { done: Object.keys(draft.files).length, total: Object.keys(draft.files).length };
  const daysLeft = draftDaysRemaining(draft, now);
  const expiringSoon = isDraftExpiringSoon(draft, now);

  useEffect(() => {
    // Safe default: focus "Keep it", never the destructive button,
    // so an accidental Enter cannot delete the draft.
    if (confirming) keepButtonRef.current?.focus();
    else if (restoreDeleteFocus) {
      deleteButtonRef.current?.focus();
      setRestoreDeleteFocus(false);
    }
  }, [confirming, restoreDeleteFocus]);

  return (
    <article className="card space-y-2">
      <h2 className="type-h4">{draft.label}</h2>
      <p className="text-sm" role="status">
        {progress.done} of {progress.total} {checklist ? 'checklist items ready' : 'documents'}
      </p>
      <p className="text-sm text-secondary">Saved {formatDraftDate(draft.savedAt)}</p>
      <p className="text-sm text-secondary">Expires {formatDraftDate(draftExpiryDate(draft.savedAt))}</p>
      {expiringSoon && (
        <p className="text-sm font-semibold" role="status">
          Expires in {daysLeft} {daysLeft === 1 ? 'day' : 'days'} — save again to keep it.
        </p>
      )}
      <div
        className="flex flex-wrap gap-2"
        onKeyDown={(event) => {
          if (confirming && event.key === 'Escape') {
            setRestoreDeleteFocus(true);
            setConfirming(false);
          }
        }}
      >
        <Link className="btn-primary" to={`/exams/${draft.slug}`}>Resume</Link>
        {confirming ? (
          <>
            <span id={confirmationId} className="text-sm font-semibold">Delete this draft?</span>
            <button
              type="button"
              className="btn-secondary"
              aria-describedby={confirmationId}
              onClick={() => onDelete(draft.slug)}
            >
              Yes, delete
            </button>
            <button
              ref={keepButtonRef}
              type="button"
              className="btn-secondary"
              aria-describedby={confirmationId}
              onClick={() => {
                setRestoreDeleteFocus(true);
                setConfirming(false);
              }}
            >
              Keep it
            </button>
          </>
        ) : (
          <button
            ref={(button) => {
              deleteButtonRef.current = button;
              registerDeleteButton?.(draft.slug, button);
            }}
            type="button"
            className="btn-secondary"
            onClick={() => setConfirming(true)}
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}

export default function MyDraftsPage({ store = draftStore() }: { store?: DraftStore } = {}) {
  const [drafts, setDrafts] = useState<ExamDraft[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [now] = useState(() => Date.now());
  const [confirmingAll, setConfirmingAll] = useState(false);
  const [focusAfterDelete, setFocusAfterDelete] = useState<
    { type: 'draft'; slug: string } | { type: 'heading' } | null
  >(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const keepAllButtonRef = useRef<HTMLButtonElement>(null);
  const deleteAllButtonRef = useRef<HTMLButtonElement>(null);
  const [restoreDeleteAllFocus, setRestoreDeleteAllFocus] = useState(false);
  const deleteButtonRefs = useRef(new Map<string, HTMLButtonElement>());
  const registerDeleteButton = useCallback((slug: string, button: HTMLButtonElement | null) => {
    if (button) deleteButtonRefs.current.set(slug, button);
    else deleteButtonRefs.current.delete(slug);
  }, []);

  useEffect(() => {
    let cancelled = false;
    listDrafts(store, Date.now())
      .then((loaded) => {
        if (!cancelled) { setDrafts(loaded); setLoadError(''); }
      })
      .catch((error) => {
        // Loading failure is not an empty list.
        console.warn('Draft list failed to load.', error);
        if (!cancelled) setLoadError(storageErrorMessage(error, 'load'));
      });
    return () => {
      cancelled = true;
    };
  }, [store, reloadKey]);

  useEffect(() => {
    // Safe default for delete-all too: focus "Keep them" on open, and
    // return focus to "Delete all drafts" when the confirm is cancelled
    // or the delete fails.
    if (confirmingAll) keepAllButtonRef.current?.focus();
    else if (restoreDeleteAllFocus) {
      deleteAllButtonRef.current?.focus();
      setRestoreDeleteAllFocus(false);
    }
  }, [confirmingAll, restoreDeleteAllFocus]);

  useEffect(() => {
    if (!focusAfterDelete) return;
    if (focusAfterDelete.type === 'heading') headingRef.current?.focus();
    else (deleteButtonRefs.current.get(focusAfterDelete.slug) ?? headingRef.current)?.focus();
    setFocusAfterDelete(null);
  }, [drafts, focusAfterDelete]);

  async function remove(slug: string) {
    const index = drafts?.findIndex((draft) => draft.slug === slug) ?? -1;
    const nextDraft = index < 0
      ? undefined
      : drafts?.[index + 1] ?? drafts?.[index - 1];
    try {
      await store.remove(slug);
    } catch (error) {
      console.warn('Draft delete failed.', error);
      setActionError(storageErrorMessage(error, 'delete'));
      return;
    }
    setActionError('');
    setDrafts((current) => (current ? current.filter((draft) => draft.slug !== slug) : current));
    setFocusAfterDelete(nextDraft ? { type: 'draft', slug: nextDraft.slug } : { type: 'heading' });
  }

  async function removeAll() {
    try {
      await store.clear();
    } catch (error) {
      console.warn('Delete all drafts failed.', error);
      setActionError(storageErrorMessage(error, 'delete'));
      setRestoreDeleteAllFocus(true);
      setConfirmingAll(false);
      return;
    }
    setActionError('');
    setDrafts([]);
    setConfirmingAll(false);
    // The confirm buttons are gone; move focus to the heading instead
    // of dropping it on the page body.
    setFocusAfterDelete({ type: 'heading' });
  }

  return (
    <section className="space-y-4">
      <h1 ref={headingRef} tabIndex={-1} className="type-h1">My Drafts</h1>
      <p>Drafts you saved on this device. Open one to carry on where you left off.</p>

      {actionError && <p role="alert" className="text-sm font-semibold">{actionError}</p>}
      {loadError ? (
        <>
          <p role="alert">{loadError}</p>
          <p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => { setLoadError(''); setDrafts(null); setReloadKey((k) => k + 1); }}
            >
              Try again
            </button>
          </p>
        </>
      ) : drafts === null ? (
        <p role="status">Loading your drafts…</p>
      ) : drafts.length === 0 ? (
        <p role="status">No drafts yet. Open an exam and save your progress.</p>
      ) : (
        <>
          <div className="space-y-3">
            {drafts.map((draft) => (
              <DraftCard
                key={draft.slug}
                draft={draft}
                now={now}
                onDelete={(slug) => void remove(slug)}
                registerDeleteButton={registerDeleteButton}
              />
            ))}
          </div>
          {confirmingAll ? (
            <p
              className="flex flex-wrap items-center gap-2"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  setRestoreDeleteAllFocus(true);
                  setConfirmingAll(false);
                }
              }}
            >
              <span className="text-sm font-semibold">Delete all drafts?</span>
              <button type="button" className="btn-secondary" onClick={() => void removeAll()}>
                Yes, delete all
              </button>
              <button
                ref={keepAllButtonRef}
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setRestoreDeleteAllFocus(true);
                  setConfirmingAll(false);
                }}
              >
                Keep them
              </button>
            </p>
          ) : (
            <p>
              <button
                ref={deleteAllButtonRef}
                type="button"
                className="btn-secondary"
                onClick={() => setConfirmingAll(true)}
              >
                Delete all drafts
              </button>
            </p>
          )}
        </>
      )}

      <div className="space-y-1 text-xs text-secondary">
        <h2 className="type-h4 text-primary">Good to know</h2>
        {LIMITATION_LINES.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </section>
  );
}
