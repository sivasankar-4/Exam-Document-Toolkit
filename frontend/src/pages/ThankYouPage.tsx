import { useState } from 'react';
import { Link } from 'react-router-dom';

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

export default function ThankYouPage() {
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
        <p className="text-sm text-secondary">Your documents are ready — good luck with your application.</p>
      </div>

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
