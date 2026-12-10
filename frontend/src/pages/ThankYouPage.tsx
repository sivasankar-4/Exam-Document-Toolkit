import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

/**
 * Thank-you page (owner, 2026-12-08): where an applicant lands after a
 * Download All ZIP was actually built and handed to the browser from an
 * exam page. A failed download never lands here — the exam page stays put
 * and shows its fallback note instead (see downloadAllZip in
 * ExamProfilePage.tsx).
 *
 * The share URL is the site's own origin at runtime: hosting/domain are
 * not final yet, so nothing is hard-coded.
 */

export const SHARE_TEXT =
  'I prepared my exam documents with Exam Document Toolkit — it shows the exact photo, '
  + 'signature and document requirements for your exam and helps you get them ready. Try it:';

/** The site's own root URL at runtime (origin-based, never hard-coded). */
export function siteUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/`;
  }
  return '/';
}

/** Fallback share links for the three channels, built from the site URL. */
export function shareTargets(url: string, text: string = SHARE_TEXT) {
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`,
    x: `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
  };
}

/**
 * The checklist report (owner, 2026-12-08): after a Download All, the
 * applicant sees what they just downloaded and what is still pending —
 * one row per required upload document of the exam. The exam page passes
 * it in the navigation state and also stores it under this key as a
 * fallback; a direct visit to /thank-you has neither and shows the plain
 * thank-you content, unchanged.
 */
export interface ThankYouChecklistRow {
  label: string;
  done: boolean;
}

export interface ThankYouChecklist {
  examLabel: string;
  rows: ThankYouChecklistRow[];
}

export const THANK_YOU_CHECKLIST_KEY = 'exam-toolkit-thank-you-checklist';

function isChecklist(value: unknown): value is ThankYouChecklist {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as ThankYouChecklist;
  return typeof candidate.examLabel === 'string' && Array.isArray(candidate.rows)
    && candidate.rows.every((row) => row && typeof row.label === 'string' && typeof row.done === 'boolean');
}

/** Read (and clear) the fallback checklist the exam page stored. */
export function readStoredChecklist(): ThankYouChecklist | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(THANK_YOU_CHECKLIST_KEY);
    sessionStorage.removeItem(THANK_YOU_CHECKLIST_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isChecklist(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export default function ThankYouPage({ checklist: checklistProp }: { checklist?: ThankYouChecklist | null } = {}) {
  const location = useLocation();
  const [storedChecklist] = useState<ThankYouChecklist | null>(
    () => (checklistProp === undefined ? readStoredChecklist() : null),
  );
  const stateChecklist = (location.state as { checklist?: unknown } | null)?.checklist;
  const checklist = checklistProp !== undefined
    ? checklistProp
    : (isChecklist(stateChecklist) ? stateChecklist : storedChecklist);
  const url = siteUrl();
  const targets = shareTargets(url);
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  async function share() {
    // Web Share API where the browser offers it; otherwise copy the link,
    // which is the one share action every browser can do.
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      try {
        await navigator.share({ title: 'Exam Document Toolkit', text: SHARE_TEXT, url });
        return;
      } catch {
        // The user closed the share sheet — fall through to copying.
      }
    }
    await copyLink();
  }

  return (
    <section className="card mx-auto w-full max-w-[720px] space-y-6 px-5 py-10 text-center sm:px-8">
      <div className="space-y-2">
        <h1 className="type-h1">Thank you for using Exam Document Toolkit ☺️</h1>
        {checklist && checklist.rows.length > 0 && (
          <p className="text-sm text-secondary">
            Only ready files are included in the ZIP.
            {checklist.rows.some((row) => !row.done)
              && ' Required documents marked Pending below are not included.'}
          </p>
        )}
      </div>

      {checklist && checklist.rows.length > 0 && (
        <div className="space-y-2">
          <h2 className="type-h4">Your {checklist.examLabel} checklist</h2>
          <ul className="mx-auto w-fit space-y-1 text-left text-sm">
            {checklist.rows.map((row) => (
              <li key={row.label}>
                {row.done ? `✓ ${row.label} — Done` : `✕ ${row.label} — Pending`}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="type-h4">Share with your friends</h2>
        <p className="text-sm text-secondary">
          Know someone applying for an exam too? Help them get their documents ready.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-primary" onClick={() => void share()}>
            Share
          </button>
          <a className="btn-secondary" href={targets.whatsapp} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
          <a className="btn-secondary" href={targets.telegram} target="_blank" rel="noopener noreferrer">
            Telegram
          </a>
          <a className="btn-secondary" href={targets.x} target="_blank" rel="noopener noreferrer">
            X
          </a>
          <button type="button" className="btn-secondary" onClick={() => void copyLink()}>
            {copied ? 'Link copied' : 'Copy Link'}
          </button>
        </div>
      </div>

      <p className="text-sm">
        <Link className="font-medium text-primary underline" to="/exams">
          Prepare documents for another exam
        </Link>
      </p>
    </section>
  );
}
