import { useEffect, useState } from 'react';
import type { Scope } from '../modelB/api';

// Editorial review dates, not NTA deadlines. See the maintenance note.
const REVIEW_BY = Date.parse('2027-01-02T00:00:00+05:30');
const FAQ = 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf';
const ADVISORY = 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/10/202610281658843201.pdf';
const OFFICIAL_SITE = 'https://jeemain.nta.nic.in/';

const items = [
  {
    title: 'Class 10 record',
    guidance: 'Enter the name and date of birth from your Class 10 record. FAQ Q22 says an Aadhaar name mismatch alone does not affect candidature. Contact NTA if identity verification fails.',
    sources: [{ label: '28 Oct advisory, para 2(iii)', href: ADVISORY }, { label: 'FAQ Q22', href: FAQ + '#page=4' }],
  },
  {
    title: 'Registration sign-in',
    guidance: 'Use your own credentials. Complete re-KYC before applying if using DigiLocker. Separate passport routes exist for NRIs without Aadhaar and foreign nationals, including OCI.',
    sources: [{ label: 'FAQ Q3-4', href: FAQ + '#page=1' }, { label: 'FAQ Q5, Q9', href: FAQ + '#page=2' }],
  },
  {
    title: 'Optional identifiers',
    guidance: 'APAAR is not mandatory. Candidates sitting Class 12 in 2026-27 can select Not-Available if their registration, enrolment or roll number is unavailable.',
    sources: [{ label: 'FAQ Q6', href: FAQ + '#page=2' }, { label: 'FAQ Q23', href: FAQ + '#page=4' }],
  },
  {
    title: 'Category proof (only if applicable)',
    guidance: 'If claiming a category, prepare the certificate number, issue date and issuing authority; if applied and pending, prepare the receipt number, application date and issuing authority. Enter them on the NTA portal, not as a certificate upload. Keep the actual certificate for admission verification.',
    sources: [{ label: 'FAQ Q30', href: FAQ + '#page=6' }],
  },
  {
    title: 'Live photograph',
    guidance: 'Capture the live photo through the official application process. The scanned-photo resizer cannot replace that step.',
    sources: [{ label: 'FAQ Q24', href: FAQ + '#page=4' }],
  },
] as const;

function ReadinessPanel() {
  // Start identically during prerender and hydration. A local clock can only
  // mark this guide stale; it cannot prove an official notice is current.
  const [stale, setStale] = useState(false);
  const [reviewed, setReviewed] = useState<Record<string, boolean>>({});
  useEffect(() => {
    const review = () => setStale(Date.now() >= REVIEW_BY);
    review();
    window.addEventListener('focus', review);
    return () => window.removeEventListener('focus', review);
  }, []);

  return (
    <details className="rounded-xl border border-line px-3" data-testid="jee-pre-application">
      <summary className="cursor-pointer min-h-[44px] py-3 text-sm font-semibold">
        Before applying: JEE Main 2027
      </summary>
      <div className="space-y-3 pb-3 text-sm">
        <div className="space-y-1">
          <span className="block font-semibold">Session 1 preparation guide</span>
          <span className="block text-secondary">
            Session 1 registration is closed. For future applications, check the current official notice; this is not a Session 2 registration announcement.
          </span>
          <span className="block text-secondary">Sources reviewed 30 Dec 2026. Recheck by 2 Jan 2027 or whenever NTA issues a new notice.</span>
          {stale && <span className="block font-semibold">Update needed: this guide may be outdated. Check NTA before relying on it.</span>}
          <a className="inline-flex min-h-[44px] items-center py-2 text-primary underline" href={OFFICIAL_SITE} target="_blank" rel="noopener noreferrer">Official JEE Main notices</a>
        </div>
        <span className="block text-secondary">Tick to mark a tip reviewed, not a requirement completed. Nothing here is saved or sent. No check guarantees eligibility or acceptance.</span>
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.title} className="min-w-0 rounded-lg border border-line px-3 py-2">
              <label className="flex min-h-[44px] items-start gap-2">
                <input
                  type="checkbox"
                  autoComplete="off"
                  className="mt-1 h-5 w-5 shrink-0"
                  aria-label={'Reviewed: ' + item.title}
                  checked={!!reviewed[item.title]}
                  onChange={(event) => {
                    const checked = event.currentTarget.checked;
                    setReviewed((current) => ({ ...current, [item.title]: checked }));
                  }}
                />
                <span className="min-w-0">
                  <span className="block font-semibold">{item.title}</span>
                  <span className="block text-secondary">{item.guidance}</span>
                </span>
              </label>
              <div className="flex flex-wrap gap-x-3">
                {item.sources.map((source) => (
                  <a key={source.label} className="inline-flex min-h-[44px] items-center text-primary underline" href={source.href} target="_blank" rel="noopener noreferrer">
                    {source.label}
                  </a>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}

// No other cycle, session, or stage inherits these edition-specific tips.
export default function JeeApplicationReadiness({ scope }: { scope: Scope }) {
  if (scope.examSlug !== 'jee-main' || scope.cycleKey !== '2027'
    || scope.sessionKey !== 'session-1' || scope.stageKey !== 'online-application') return null;
  return <ReadinessPanel />;
}
