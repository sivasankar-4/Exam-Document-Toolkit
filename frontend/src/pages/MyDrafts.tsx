import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  draftDaysRemaining, draftExpiryDate, draftProgress, draftStore, formatDraftDate,
  isDraftExpiringSoon, listDrafts,
  type DraftStore, type ExamDraft,
} from '../drafts/drafts';
import { EXAM_PROFILE_ENTRIES } from '../modelB/profiles';

/**
 * My Drafts (owner directions, 2026-12-08): one card per saved exam
 * draft, stored only in this browser (IndexedDB — see drafts/drafts.ts).
 * A card shows the exam, how many of its required documents are in the
 * draft, when it was saved and when it expires, and offers Resume and
 * Delete. Drafts expire 30 days after saving; expired ones are removed
 * when this page loads. The limitations of browser-only storage are
 * stated on the page in short lines — not hidden.
 */

/** The exam's required upload documents — portal steps are not files and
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
  'Drafts are deleted automatically after 30 days.',
  'Nothing is uploaded to a server.',
];

export function DraftCard({
  draft, now, onDelete,
}: {
  draft: ExamDraft;
  now: number;
  onDelete: (slug: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const keys = requiredUploadKeys(draft.slug);
  const progress = keys.length > 0
    ? draftProgress(draft, keys)
    : { done: Object.keys(draft.files).length, total: Object.keys(draft.files).length };
  const daysLeft = draftDaysRemaining(draft, now);
  const expiringSoon = isDraftExpiringSoon(draft, now);
  return (
    <article className="card space-y-2">
      <h2 className="type-h4">{draft.label}</h2>
      <p className="text-sm" role="status">
        {progress.done} of {progress.total} documents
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
            <span className="text-sm font-semibold">Delete this draft?</span>
            <button type="button" className="btn-secondary" onClick={() => onDelete(draft.slug)}>
              Yes, delete
            </button>
            <button type="button" className="btn-secondary" onClick={() => setConfirming(false)}>
              Keep it
            </button>
          </>
        ) : (
          <button type="button" className="btn-secondary" onClick={() => setConfirming(true)}>
            Delete
          </button>
        )}
      </div>
    </article>
  );
}

export default function MyDraftsPage({ store = draftStore() }: { store?: DraftStore } = {}) {
  const [drafts, setDrafts] = useState<ExamDraft[] | null>(null);
  const [now] = useState(() => Date.now());
  const [confirmingAll, setConfirmingAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listDrafts(store, Date.now())
      .then((loaded) => {
        if (!cancelled) setDrafts(loaded);
      })
      .catch(() => {
        if (!cancelled) setDrafts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [store]);

  async function remove(slug: string) {
    await store.remove(slug);
    setDrafts((current) => (current ? current.filter((draft) => draft.slug !== slug) : current));
  }

  async function removeAll() {
    await store.clear();
    setDrafts([]);
    setConfirmingAll(false);
  }

  return (
    <section className="space-y-4">
      <h1 className="type-h1">My Drafts</h1>
      <p>Drafts you saved on this device. Open one to carry on where you left off.</p>

      {drafts === null ? (
        <p role="status">Loading your drafts…</p>
      ) : drafts.length === 0 ? (
        <p role="status">No drafts yet. Open an exam and save your progress.</p>
      ) : (
        <>
          <div className="space-y-3">
            {drafts.map((draft) => (
              <DraftCard key={draft.slug} draft={draft} now={now} onDelete={(slug) => void remove(slug)} />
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
