import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  draftDaysRemaining, draftExpiryDate, draftProgress, draftStore, formatDraftDate,
  isDraftExpiringSoon, listDrafts, storageErrorMessage,
  type DraftStore, type ExamDraft,
} from '../drafts/drafts';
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

/** The exam's required upload files — portal steps are not files and
 *  never count toward draft progress. */
export function requiredUploadKeys(slug: string): string[] {
  const entry = EXAM_PROFILE_ENTRIES.find((candidate) => candidate.slug === slug);
  if (!entry) return [];
  return entry.profile.rules
    .filter((rule) => rule.fulfillment !== 'OFFICIAL_PORTAL' && rule.requiredness === 'REQUIRED')
    .map((rule) => rule.documentKey);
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
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);
  const confirmationId = useId();
  const keys = requiredUploadKeys(draft.slug);
  const progress = keys.length > 0
    ? draftProgress(draft, keys)
    : { done: Object.keys(draft.files).length, total: Object.keys(draft.files).length };
  const daysLeft = draftDaysRemaining(draft, now);
  const expiringSoon = isDraftExpiringSoon(draft, now);

  useEffect(() => {
    if (confirming) confirmButtonRef.current?.focus();
    else if (restoreDeleteFocus) {
      deleteButtonRef.current?.focus();
      setRestoreDeleteFocus(false);
    }
  }, [confirming, restoreDeleteFocus]);

  return (
    <article className="card space-y-2">
      <h2 className="type-h4">{draft.label}</h2>
      <p className="text-sm" role="status">
        {progress.done} of {progress.total} {keys.length > 0 ? 'required files in this draft' : 'documents'}
      </p>
      <p className="text-sm text-secondary">Saved {formatDraftDate(draft.savedAt)}</p>
      <p className="text-sm text-secondary">Expires {formatDraftDate(draftExpiryDate(draft.savedAt))}</p>
      {expiringSoon && (
        <p className="text-sm font-semibold" role="status">
          Expires in {daysLeft} {daysLeft === 1 ? 'day' : 'days'} — save again to keep it.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Link className="btn-primary" to={`/exams/${draft.slug}`}>Resume</Link>
        {confirming ? (
          <>
            <span id={confirmationId} className="text-sm font-semibold">Delete this draft?</span>
            <button
              ref={confirmButtonRef}
              type="button"
              className="btn-secondary"
              aria-describedby={confirmationId}
              onClick={() => onDelete(draft.slug)}
            >
              Yes, delete
            </button>
            <button
              type="button"
              className="btn-secondary"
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
      setConfirmingAll(false);
      return;
    }
    setActionError('');
    setDrafts([]);
    setConfirmingAll(false);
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
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">Delete all drafts?</span>
              <button type="button" className="btn-secondary" onClick={() => void removeAll()}>
                Yes, delete all
              </button>
              <button type="button" className="btn-secondary" onClick={() => setConfirmingAll(false)}>
                Keep them
              </button>
            </p>
          ) : (
            <p>
              <button type="button" className="btn-secondary" onClick={() => setConfirmingAll(true)}>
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
