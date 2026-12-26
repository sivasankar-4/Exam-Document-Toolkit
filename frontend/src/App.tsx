import { syncMetadata } from './seo';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { ToolkitProvider } from './state/ToolkitContext';
import Home from './pages/Home';
import { ApplicantSessionProvider, applicantJourneyEnabled } from './pages/ApplicantSession';
import ExamDirectory, { EXAM_CATEGORIES } from './pages/ExamDirectory';
import { browserScrollEnvironment, createScrollManager, hashTargetId } from './scrollManager';
import { About, Contact, HowItWorks, Privacy, Terms } from './pages/StaticPages';
import ThankYouPage from './pages/ThankYouPage';
import NeetPage from './pages/NeetPage';
import { EXAM_PROFILE_META } from './modelB/profileMeta';

// Route-level code splitting: the heavy pages — the dashboard (jszip), the
// PDF toolkit and the validation path (pdf-lib) and the admin platform —
// load on demand so the main bundle stays small and the homepage is usable
// without downloading the processing libraries.
const ApplicantCategories = lazy(() => import('./pages/ApplicantJourney').then((m) => ({ default: m.ApplicantCategories })));
const ApplicantExams = lazy(() => import('./pages/ApplicantJourney').then((m) => ({ default: m.ApplicantExams })));
const ApplicantRequirements = lazy(() => import('./pages/ApplicantJourney').then((m) => ({ default: m.ApplicantRequirements })));
// Resolve the data inside Suspense so static HTML contains the checklist too.
const ExamProfilePage = lazy(async () => {
  const [{ default: Page }, { profileEntryForSlug }] = await Promise.all([
    import('./pages/ExamProfilePage'), import('./modelB/profiles'),
  ]);
  return { default: ({ slug }: { slug: string }) =>
    <Page key={slug} slug={slug} entry={profileEntryForSlug(slug) ?? undefined} /> };
});
const MyDraftsPage = lazy(() => import('./pages/MyDrafts'));
const ImageToolPage = lazy(() => import('./pages/ImageToolPage'));
const PdfTools = lazy(() => import('./pages/PdfTools'));
const IndependentTools = lazy(() => import('./pages/IndependentTools'));
const CustomSpecPage = lazy(() => import('./pages/CustomSpecPage'));
const AdminLogin = lazy(() => import('./pages/Admin').then((m) => ({ default: m.AdminLogin })));
const AdminDashboard = lazy(() => import('./pages/Admin').then((m) => ({ default: m.AdminDashboard })));

function RouteFallback() {
  return (
    <div className="card text-sm text-secondary" role="status">
      Loading…
    </div>
  );
}

// Scroll policy lives in scrollManager.ts (unit-tested there): top on
// forward navigation, restored position on Back/Forward, hash targets
// (/#faq) scrolled into view. Focus is never moved.
function ScrollManager() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const managerRef = useRef<ReturnType<typeof createScrollManager> | null>(null);
  if (managerRef.current === null) {
    managerRef.current = createScrollManager(browserScrollEnvironment());
  }
  useEffect(() => managerRef.current?.start(), []);
  useEffect(() => {
    managerRef.current?.onNavigate(location, navigationType);
  }, [location, navigationType]);
  return null;
}

// Unknown URLs get an honest not-found page instead of silently rendering
// the homepage under the wrong address (Phase 2, D2).
function NotFound() {
  return (
    <section className="space-y-4">
      <h1 className="type-h1">Page not found</h1>
      <p className="text-secondary">
        This page does not exist. The link may be mistyped, or the examination page you are
        looking for may have moved.
      </p>
      <p>
        <Link className="btn-primary" to="/exams">Find your examination</Link>
      </p>
      <p>
        <Link className="text-primary underline" to="/">Go to the homepage</Link>
      </p>
    </section>
  );
}

const NAV = [
  { to: '/', label: 'Home' },
  { to: '/exams', label: 'Examinations' },
  { to: '/tools', label: 'Independent Tools' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/drafts', label: 'My Drafts' },
];

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex min-h-[44px] items-center rounded px-3 py-2 text-sm font-semibold transition-colors duration-150 ${
      isActive ? 'bg-primary-subtle text-primary' : 'text-ink hover:bg-subtle'
    }`;
  return (
    <header
      className="sticky top-0 z-20 border-b border-line bg-surface"
      onKeyDown={(event) => {
        // Escape closes the mobile menu from anywhere inside it (button
        // or a navigation link) and returns focus to the menu button.
        if (event.key === 'Escape' && menuOpen) {
          setMenuOpen(false);
          menuButtonRef.current?.focus();
        }
      }}
    >
      <div className="mx-auto flex h-16 w-full max-w-content items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary text-base font-bold text-white">
            E
          </span>
          <span className="truncate leading-tight">
            <span className="block text-sm font-bold text-navy">Exam Document Toolkit</span>
            <span className="block text-[11px] text-secondary">Everything you need made simple</span>
          </span>
        </Link>
        <nav className="ml-auto hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <button
            ref={menuButtonRef}
            type="button"
            className="btn-secondary lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav id="mobile-nav" className="border-t border-line bg-surface px-4 py-2 lg:hidden" aria-label="Mobile">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `flex min-h-[44px] items-center rounded px-3 py-2 text-sm font-semibold ${
                  isActive ? 'bg-primary-subtle text-primary' : 'text-ink hover:bg-subtle'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}

const FOOTER_COLUMNS: Array<{ heading: string; links: Array<{ label: string; to: string }> }> = [
  {
    heading: 'Product',
    links: [
      { label: 'Home', to: '/' },
      { label: 'Examinations', to: '/exams' },
      { label: 'Independent Tools', to: '/tools' },
      { label: 'How It Works', to: '/how-it-works' },
      { label: 'FAQ', to: '/#faq' },
      { label: 'My Drafts', to: '/drafts' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy Policy', to: '/privacy' },
      { label: 'Terms & Conditions', to: '/terms' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About Us', to: '/about' },
      { label: 'Contact / Support', to: '/contact' },
    ],
  },
];

function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid w-full max-w-content gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6 lg:px-8">
        {FOOTER_COLUMNS.map((column) => (
          <nav key={column.heading} aria-label={`Footer — ${column.heading}`}>
            <p className="text-xs font-semibold uppercase tracking-wide text-secondary">
              {column.heading}
            </p>
            <ul className="mt-1">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link to={link.to} className="inline-flex min-h-[44px] items-center text-sm text-secondary hover:text-primary">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex w-full max-w-content flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-secondary sm:px-6 lg:px-8">
          <p>© 2026 Exam Document Toolkit</p>
          <p>Specifications are taken from official notifications.</p>
        </div>
      </div>
    </footer>
  );
}

export function AppRoutes() {
  const location = useLocation();
  return (
    // Keyed by pathname: without this, React Router wraps navigation in a
    // transition and keeps the old page on screen while the next lazy
    // chunk loads, so clicks look like they did nothing. The key forces
    // the Loading fallback to show immediately on every page change.
    <Suspense key={location.pathname} fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/exams" element={applicantJourneyEnabled() ? <ApplicantCategories /> : <ExamDirectory />} />
        {/* Owner decision 2026-12-07: JEE is a single exam whose requirements
            are the same for every session, so it has no category step — the
            category URL redirects straight to the one JEE Main page. This
            exact route must stay above the generic category route so it wins
            in both journey modes. */}
        <Route path="/exams/category/jee" element={<Navigate to="/exams/jee-main" replace />} />
        {/* NEET is likewise a single exam with no sub-examinations (owner
            decision 2026-12-07): its category URL redirects straight to the
            NEET page, above the generic category route so it wins in both
            journey modes. */}
        <Route path="/exams/category/neet" element={<Navigate to="/exams/neet" replace />} />
        <Route path="/exams/category/:categorySlug" element={applicantJourneyEnabled() ? <ApplicantExams /> : <ExamDirectory />} />
        {/* NEET waiting page: no researched profile exists yet — the NEET UG
            2027 bulletin is unpublished — so NEET has this standalone page
            instead of a combined profile page. */}
        <Route path="/exams/neet" element={<NeetPage />} />
        {/* Combined one-page flow for every exam with a researched
            requirement profile (modelB/profiles.ts): clicking the exam lands
            directly on the page — requirements and preparation together, no
            intermediate step. The canonical URL is /exams/<slug>; the
            historic /requirements and /prepare URLs render the same page.
            These exact routes win over the gated dynamic route below; remove
            an entry when a Model B profile for its scope is activated. */}
        {EXAM_PROFILE_META.map((entry) => (
          <Route key={entry.slug} path={`/exams/${entry.slug}`} element={<ExamProfilePage slug={entry.slug} />} />
        ))}
        {EXAM_PROFILE_META.map((entry) => (
          <Route key={`${entry.slug}-requirements`} path={`/exams/${entry.slug}/requirements`} element={<ExamProfilePage slug={entry.slug} />} />
        ))}
        {EXAM_PROFILE_META.map((entry) => (
          <Route key={`${entry.slug}-prepare`} path={`/exams/${entry.slug}/prepare`} element={<ExamProfilePage slug={entry.slug} />} />
        ))}
        {applicantJourneyEnabled() && <Route path="/exams/:examSlug/requirements" element={<ApplicantRequirements />} />}
        <Route path="/exams/legacy" element={<Navigate to="/exams" replace />} />
        <Route path="/exams/:examinationId/recruitments" element={<Navigate to="/exams" replace />} />
        <Route path="/recruitments/:recruitmentId/notifications" element={<Navigate to="/exams" replace />} />
        <Route path="/notifications/:notificationId" element={<Navigate to="/exams" replace />} />
        <Route path="/tools" element={<IndependentTools />} />
        <Route path="/tools/photo" element={<ImageToolPage variant="photo" />} />
        <Route path="/tools/signature" element={<ImageToolPage variant="signature" />} />
        <Route path="/tools/thumb" element={<ImageToolPage variant="thumb" />} />
        <Route path="/tools/declaration" element={<ImageToolPage variant="declaration" />} />
        <Route path="/tools/pdf" element={<PdfTools />} />
        <Route path="/tools/custom" element={<CustomSpecPage />} />
        <Route path="/thank-you" element={<ThankYouPage />} />
        <Route path="/drafts" element={<MyDraftsPage />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/about" element={<About />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}

// Per-page browser titles (SEO + tab clarity). Static routes are matched
// exactly; the two dynamic examination routes fall back to section titles.
const PAGE_TITLES: Record<string, string> = {
  '/': 'Exam Document Toolkit — Prepare Documents for Supported Exams',
  '/exams': 'Examinations — Exam Document Toolkit',
  '/tools': 'Independent Tools — Exam Document Toolkit',
  '/tools/photo': 'Photo Resizer — Exam Document Toolkit',
  '/tools/signature': 'Signature Resizer — Exam Document Toolkit',
  '/tools/thumb': 'Thumb Impression Resizer — Exam Document Toolkit',
  '/tools/declaration': 'Declaration Resizer — Exam Document Toolkit',
  '/tools/pdf': 'PDF Tools — Exam Document Toolkit',
  '/tools/custom': 'Custom Image Resizer — Exam Document Toolkit',
  '/thank-you': 'Thank You — Exam Document Toolkit',
  '/drafts': 'My Drafts — Exam Document Toolkit',
  '/exams/neet': 'NEET — Exam Document Toolkit',
  '/how-it-works': 'How It Works — Exam Document Toolkit',
  '/about': 'About — Exam Document Toolkit',
  '/privacy': 'Privacy — Exam Document Toolkit',
  '/terms': 'Terms — Exam Document Toolkit',
  '/contact': 'Help & Contact — Exam Document Toolkit',
};

export function titleForPath(pathname: string): string {
  if (pathname.startsWith('/admin')) return 'Admin — Exam Document Toolkit';
  const exact = PAGE_TITLES[pathname];
  if (exact) return exact;
  // Combined profile pages: the title names the actual exam, derived from
  // the registry entry, and the canonical and historic URLs of one exam
  // share it (Phase 2, D5).
  const profileMatch = pathname.match(/^\/exams\/([\w-]+)(?:\/(?:requirements|prepare))?\/?$/);
  if (profileMatch) {
    const entry = EXAM_PROFILE_META.find((candidate) => candidate.slug === profileMatch[1]);
    if (entry) {
      return `${entry.examName} Documents — Requirements & Preparation — Exam Document Toolkit`;
    }
  }
  const categoryMatch = pathname.match(/^\/exams\/category\/([\w-]+)\/?$/);
  if (categoryMatch) {
    const category = EXAM_CATEGORIES.find((candidate) => candidate.slug === categoryMatch[1]);
    if (category) {
      // "Other Government Exams" already ends in Exams — do not append
      // "Examinations" and produce "Other Government Exams Examinations".
      const heading = /\bExams?$|\bExaminations?$/.test(category.label)
        ? category.label : `${category.label} Examinations`;
      return `${heading} — Exam Document Toolkit`;
    }
    return 'Page Not Found — Exam Document Toolkit';
  }
  // Model B dynamic requirements route (flag-gated): the exam name is not
  // known from the URL alone, so keep the section title.
  if (pathname.endsWith('/requirements')) return 'Document Requirements — Exam Document Toolkit';
  // Legacy redirect sources keep the section title for the instant before
  // the redirect lands; anything else is the not-found page.
  if (pathname === '/exams/legacy' || /^\/exams\/[\w-]+\/recruitments\/?$/.test(pathname)
    || /^\/recruitments\/[\w-]+\/notifications\/?$/.test(pathname)
    || /^\/notifications\/[\w-]+\/?$/.test(pathname)) {
    return 'Examinations — Exam Document Toolkit';
  }
  return 'Page Not Found — Exam Document Toolkit';
}

export default function App() {
  const location = useLocation();
  const previousPathname = useRef(location.pathname);
  useEffect(() => {
    syncMetadata(location.pathname, titleForPath);
  }, [location.pathname]);
  useEffect(() => {
    const pathChanged = previousPathname.current !== location.pathname;
    previousPathname.current = location.pathname;
    // Preserve the scroll manager's destination. Focusing the page heading
    // after a fragment jump would scroll the visitor back to the hero.
    const target = location.hash && document.getElementById(hashTargetId(location.hash));
    if (target) {
      target.focus({ preventScroll: true });
      return;
    }
    if (!pathChanged) return;

    let observer: MutationObserver | undefined;
    let focusTimer: number | undefined;
    const focusHeading = () => {
      const heading = document.querySelector<HTMLElement>('#main h1') ?? document.querySelector<HTMLElement>('h1');
      if (!heading) return false;
      heading.tabIndex = -1;
      heading.focus();
      return true;
    };

    if (focusHeading()) return;

    observer = new MutationObserver(() => {
      if (focusHeading()) {
        observer?.disconnect();
        if (focusTimer !== undefined) window.clearTimeout(focusTimer);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    focusTimer = window.setTimeout(() => {
      observer?.disconnect();
      const main = document.querySelector<HTMLElement>('#main, main');
      if (main) {
        main.tabIndex = -1;
        main.focus();
      }
    }, 2000);

    return () => {
      observer?.disconnect();
      if (focusTimer !== undefined) window.clearTimeout(focusTimer);
    };
  }, [location.pathname, location.hash]);
  // The admin platform is a separate experience (UI spec §3): it renders
  // without the applicant header/footer and brings its own sidebar layout.
  const isAdmin = location.pathname.startsWith('/admin');
  // Tool pages are focused work screens: the global footer does not render
  // on any /tools route (index or individual tool).
  const isTools = location.pathname === '/tools' || location.pathname.startsWith('/tools/');
  const shell = (
    <ToolkitProvider>
      <ScrollManager />
      {isAdmin ? (
        <div className="min-h-screen bg-subtle text-ink">
          <AppRoutes />
        </div>
      ) : (
        <div className="flex min-h-screen flex-col bg-subtle text-ink">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-30 focus:bg-surface focus:px-3 focus:py-2"
          >
            Skip to main content
          </a>
          <Header />
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-content flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <AppRoutes />
          </main>
          {!isTools && <Footer />}
        </div>
      )}
    </ToolkitProvider>
  );
  return applicantJourneyEnabled() ? <ApplicantSessionProvider>{shell}</ApplicantSessionProvider> : shell;
}
