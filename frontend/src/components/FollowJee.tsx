import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

// Only a bookmark. Never attach a checklist, file, identity or timestamp.
const key = 'examdocs.follow.jee-main.2027.session-1';
const portal = 'https://jeemain.nta.nic.in/';

type Notice = { label: string; url: string };
export type ReviewedStage = {
  checked: string;
  reviewBy: string;
  applications: Notice;
  citySlip: Notice;
  scribe: Notice;
  schedule: Notice;
  pastWindows: Notice[];
};

// Manual review dates in India. reviewBy is an editorial cutoff, not an NTA deadline.
const withdrawal = 'https://nta.ac.in/Download/Notice/Notice_20261224183448.pdf';
const scribeDeadline = '2027-01-04T23:50:00+05:30';
const scribeEnd = Date.parse(scribeDeadline);
export const stage: ReviewedStage = {
  checked: '2026-12-31',
  reviewBy: '2027-01-02',
  applications: { label: 'Applications closed 26 Nov 2026', url: withdrawal },
  citySlip: { label: 'City slip released 30 Dec 2026', url: 'https://nta.ac.in/Download/Notice/Notice_20261230203620.pdf' },
  scribe: { label: 'Own-scribe notice', url: 'https://nta.ac.in/Download/Notice/Notice_20261231162503.pdf' },
  schedule: { label: 'NTA exam schedule', url: 'https://nta.ac.in/Download/Notice/Notice_20261231171806.pdf' },
  pastWindows: [
    { label: 'General corrections ended 29 Nov 2026', url: 'https://nta.ac.in/Download/Notice/Notice_20261127124848.pdf' },
    { label: 'General to ST correction for eligible Hatti candidates in Trans-Giri, Sirmaur ended 25 Dec 2026',
      url: 'https://nta.ac.in/Download/Notice/Notice_20261222164757.pdf' },
    { label: 'Withdrawal ended 28 Dec 2026', url: withdrawal },
  ],
};

function readBookmark() {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(key) === '1';
  } catch {
    return null;
  }
}

function useJeeBookmark() {
  // The existing router looks for the #my-exams focus target on the first render.
  const [followed, setFollowed] = useState(readBookmark);
  const [error, setError] = useState('');
  useEffect(() => {
    function read() {
      setFollowed(readBookmark());
      setError('');
    }
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) read();
    }
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', read);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', read);
    };
  }, []);
  function toggle() {
    try {
      if (followed) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, '1');
      setFollowed(!followed);
      setError('');
    } catch {
      setError(followed ? 'Could not remove this exam. Try again.' : 'Could not save in this browser. Try again.');
    }
  }
  return { followed, error, toggle };
}

export function FollowJee() {
  const { followed, error, toggle } = useJeeBookmark();
  if (followed === null) return <p className="text-sm text-secondary">Following is unavailable in this browser. You can still use the checklist.</p>;
  return (
    <div className="flex items-center gap-3 text-sm">
      <button type="button" className="btn-secondary shrink-0" aria-describedby="follow-help" onClick={toggle}>
        {followed ? 'Unfollow' : 'Follow exam'}
      </button>
      <div id="follow-help" className="text-secondary" aria-live="polite">
        {error || (followed
          ? <Link className="inline-flex min-h-[44px] items-center text-primary underline" to="/#my-exams">View My Exams on Home</Link>
          : 'Save on this browser only. No alerts.')}
      </div>
    </div>
  );
}

function midnightIST(date: string) {
  return Date.parse(date + 'T00:00:00+05:30');
}

function noticeLink({ label, url }: Notice) {
  return <a className="inline-flex min-h-[44px] items-center text-primary underline" href={url}
    target="_blank" rel="noopener noreferrer">{label}<span className="sr-only"> (NTA PDF, new tab)</span></a>;
}

export function JeePanel({ review }: { review: ReviewedStage | null }) {
  const [now, setNow] = useState(Date.now);
  const checked = review ? midnightIST(review.checked) : NaN;
  const expiry = review ? midnightIST(review.reviewBy) : NaN;
  const known = review && checked <= now && checked < expiry && review.pastWindows.length > 0 &&
    [review.applications, review.citySlip, review.scribe, review.schedule, ...review.pastWindows]
      .every(n => n?.label && n.url.startsWith('https://nta.ac.in/Download/Notice/'));
  const current = known && now < expiry;
  const scribeActive = now >= midnightIST('2026-12-31') && now < scribeEnd;
  const nextReview = scribeActive ? Math.min(expiry, scribeEnd) : expiry;
  useEffect(() => {
    if (!current) return;
    const refresh = () => setNow(Date.now());
    const timer = window.setTimeout(refresh, Math.min(nextReview - now, 86400000));
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [current, nextReview, now]);
  return (
    <section id="my-exams" tabIndex={-1} aria-labelledby="my-exams-title"
      className="mx-auto mt-4 max-w-lg scroll-mt-24 rounded-card border border-line bg-surface p-3 text-left text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h2 id="my-exams-title" className="type-h4">My Exams</h2>
        {known && <span className="text-secondary">Notices checked <time dateTime={review.checked}>
          {new Date(checked).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' })}
        </time></span>}
      </div>
      <p className="mt-2 font-semibold">JEE Main 2027 · Session 1</p>
      {current ? noticeLink(review.applications) :
        <p className="my-2 font-semibold text-warning-text">{known ? 'Update may be out of date.' : 'Status unavailable.'}</p>}
      {current && <div>{noticeLink(review.citySlip)}</div>}
      <p>
        {current ? 'Download your city slip on the official site. This is not your admit card. NTA will issue admit cards later.' : 'Check the official site for the latest stage.'}
      </p>
      {current && scribeActive && <div className="mt-2 border-l-2 border-primary pl-3">
        <p className="font-semibold">PwD/PwBD candidates only</p>
        <p>If you chose your own scribe at registration and opted to give details at city intimation,
          use “Register Scribe Details” on the JEE site from 31 Dec 2026 to{' '}
          <time dateTime={scribeDeadline}>4 Jan 2027, 11:50 PM IST</time>. No general registration or correction.</p>
        {noticeLink(review.scribe)}
      </div>}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <a className="btn-secondary" href={portal} target="_blank" rel="noopener noreferrer">Official JEE site<span className="sr-only"> (new tab)</span></a>
        <Link className="inline-flex min-h-[44px] items-center font-semibold text-primary underline" to="/exams/jee-main">Document checklist</Link>
      </div>
      {current && <details>
        <summary className="cursor-pointer py-3 font-semibold text-primary">January 2027 exam schedule</summary>
        <p>Check NTA for your assigned date and shift. All times are IST.</p>
        <ul className="my-1 list-disc space-y-1 pl-5">
          <li>Paper 1 · 20–24 Jan, both shifts. On 28 Jan, first shift only.</li>
          <li>Paper 2A or 2B · 28 Jan, second shift. Both papers together end at 6:30 PM.</li>
        </ul>
        <p>First shift 9 AM–noon. Second shift 3–6 PM for a single paper.</p>
        {noticeLink(review.schedule)}
      </details>}
      {current && <details>
        <summary className="cursor-pointer py-3 font-semibold text-primary">Past deadlines · NTA notices</summary>
        <ul>
          {now >= scribeEnd && <li>Own-scribe window ended 4 Jan 2027, 11:50 PM IST. {noticeLink(review.scribe)}</li>}
          {review.pastWindows.map(n => <li key={n.label}>{noticeLink(n)}</li>)}
        </ul>
      </details>}
    </section>
  );
}

export function MyExams() {
  const { followed } = useJeeBookmark();
  return followed ? <JeePanel review={stage} /> : null;
}
