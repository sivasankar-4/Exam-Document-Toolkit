import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getExaminations, lastCallWasDemo } from '../api/client';
import type { Examination } from '../types';
import { DemoBadge } from '../components/ui';

// Homepage category shortcuts (UI spec Screen 01-E). These are search
// shortcuts by common name/abbreviation, not a second category taxonomy:
// each named one runs a catalogue search for that term; the generic
// "Other …" shortcuts open the full catalogue (a search for that phrase
// would match nothing and land users on an empty result list).
const CATEGORY_SHORTCUTS = [
  'SSC',
  'UPSC',
  'Banking',
  'Railways',
  'NEET',
  'JEE',
  'State PSC',
  'Other Government Exams',
  'Other Entrance Exams',
];

const TOOLS = [
  { to: '/tools/photo', title: 'Photo Maker', text: 'Crop, resize and compress a photograph to exact pixels and KB.' },
  { to: '/tools/signature', title: 'Signature Maker', text: 'Clean white background, exact size, thin strokes preserved.' },
  { to: '/tools/thumb', title: 'Thumb Impression Maker', text: 'Prepare a left/right thumb impression to specification.' },
  { to: '/tools/declaration', title: 'Declaration Maker', text: 'Prepare a handwritten declaration image to specification.' },
  { to: '/tools/pdf', title: 'PDF Tools', text: 'Image to PDF, merge, split, rotate, inspect and compress.' },
  { to: '/tools/custom', title: 'Image Compression & Custom Specification', text: 'Enter the exact dimensions and KB from your notification yourself.' },
];

const FAQS = [
  {
    q: 'Do I need an account?',
    a: 'No. There is no registration or login for applicants. You select your examination, prepare your documents and download them.',
  },
  {
    q: 'Are my documents uploaded to a server?',
    a: 'No. Photographs, signatures and PDFs are processed entirely in your browser, on your device. Nothing is stored by default.',
  },
  {
    q: 'Where do the size and dimension rules come from?',
    a: 'Only from official examination notifications, verified and published by our specification team with the source recorded. Unverified specifications are never shown as official presets.',
  },
  {
    q: 'Does a PASS mean the authority will accept my file?',
    a: 'A PASS means the file satisfies the technical rules we could verify automatically (format, size, dimensions). It is not a guarantee of acceptance — always re-check the official notification.',
  },
];

export default function Home() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const [popular, setPopular] = useState<Examination[]>([]);
  const [popularDemo, setPopularDemo] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const exams = await getExaminations();
      if (cancelled) return;
      setPopular(exams);
      setPopularDemo(lastCallWasDemo());
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-10">
      <section className="border-b border-line pb-10 pt-4 text-center">
        <h1 className="type-display mx-auto max-w-3xl">
          Prepare Every Exam Document. Without the Hassle.
        </h1>
        <p className="type-body-lg mx-auto mt-4 max-w-2xl text-secondary">
          Find your examination requirements, prepare your photo, signature and documents, and
          validate everything before applying.
        </p>
        <form
          className="mx-auto mt-6 flex max-w-xl gap-2"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/exams${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''}`);
          }}
        >
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by exam name, recruitment, authority or abbreviation — e.g. CGL, PO, NEET"
            className="input flex-1"
            aria-label="Search examinations"
          />
          <button type="submit" className="btn-primary">Search</button>
        </form>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Link to="/exams" className="btn-primary">Find My Examination</Link>
          <Link to="/tools" className="btn-secondary">Explore Document Tools</Link>
        </div>
        <p className="mt-3 text-xs text-secondary">
          No sign-up. Your documents never leave your device.
        </p>
      </section>

      <section aria-labelledby="home-categories">
        <h2 id="home-categories" className="type-h3">Examination categories</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {CATEGORY_SHORTCUTS.map((label) => (
            <Link
              key={label}
              to={label.startsWith('Other ') ? '/exams' : `/exams?q=${encodeURIComponent(label)}`}
              className="card text-center text-sm font-semibold text-navy transition-colors duration-150 hover:border-primary hover:bg-primary-subtle"
            >
              {label}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="home-how">
        <h2 id="home-how" className="type-h3">How it works</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            ['1. Select your examination', 'Find the examination, recruitment and the exact notification you are applying under.'],
            ['2. Prepare the required documents', 'Upload each original; the tool crops, resizes and compresses it to the recorded rules.'],
            ['3. Validate and download', 'Every file is checked and explained. Download individually or all together as a ZIP.'],
          ].map(([title, text]) => (
            <li key={title} className="card">
              <p className="type-h4">{title}</p>
              <p className="mt-1 text-sm text-secondary">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="home-popular">
        <h2 id="home-popular" className="type-h3">Popular examinations</h2>
        {popular.length === 0 ? (
          <p className="mt-3 text-sm text-secondary">
            No verified examinations are published yet. Verified entries appear here as their
            official notifications are checked and published — nothing is listed before that.
          </p>
        ) : (
          <>
            {popularDemo && (
              <p className="mt-3">
                <DemoBadge />{' '}
                <span className="text-sm text-secondary">
                  The specification server is not reachable; the entries below are demonstration
                  entries for exploring the interface, not verified examinations.
                </span>
              </p>
            )}
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {popular.map((exam) => (
                <li key={exam.id}>
                  <Link
                    to={`/exams/${exam.id}/recruitments`}
                    className="card block h-full transition-colors duration-150 hover:border-primary hover:bg-primary-subtle"
                  >
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="type-h4">{exam.name}</span>
                      {exam.demo && <DemoBadge />}
                    </span>
                    <span className="mt-1 block text-sm text-secondary">
                      {exam.authorityName} · {exam.category}
                      {exam.code ? ` · ${exam.code}` : ''}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="home-tools">
        <h2 id="home-tools" className="type-h3">Independent document tools</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((tool) => (
            <Link key={tool.to} to={tool.to} className="card transition-colors duration-150 hover:border-primary hover:bg-primary-subtle">
              <p className="type-h4">{tool.title}</p>
              <p className="mt-1 text-sm text-secondary">{tool.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="card" aria-labelledby="home-privacy">
        <h2 id="home-privacy" className="type-h3">Privacy and trust</h2>
        <div className="mt-2 space-y-2 text-sm text-secondary">
          <p>
            Your photograph, signature and certificates are sensitive documents. This toolkit
            processes them <strong className="text-ink">in your browser only</strong> — they are not
            uploaded, not stored and not sent to any third party or AI service. Prepared files exist
            only in your browser tab's memory until you download them; closing the tab discards
            them.
          </p>
          <p>
            Validation checks a file against the technical rules recorded from the official
            notification — file format and signature, size, and dimensions. A PASS is a technical
            result, <strong className="text-ink">not a guarantee</strong> that an examination
            authority will accept the file. Read the{' '}
            <Link to="/privacy" className="font-medium text-primary underline">privacy policy</Link>.
          </p>
        </div>
      </section>

      <section aria-labelledby="home-faq">
        <h2 id="home-faq" className="type-h3">Frequently asked questions</h2>
        <div className="mt-3 space-y-3">
          {FAQS.map((faq) => (
            <details key={faq.q} className="card">
              <summary className="cursor-pointer font-semibold text-navy">{faq.q}</summary>
              <p className="mt-2 text-sm text-secondary">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
