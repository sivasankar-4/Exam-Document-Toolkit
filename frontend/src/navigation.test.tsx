import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes, titleForPath } from './App';
import { EXAM_PROFILE_ENTRIES } from './modelB/profiles';
import ExamDirectory from './pages/ExamDirectory';
import Home from './pages/Home';
import { createScrollManager, type ScrollEnvironment } from './scrollManager';

// Phase 2 Prompt 1 fixes (D1–D7), 2026-12-10. The test environment is
// Node without a DOM, so scroll behaviour is verified against the scroll
// manager with a fake environment (the exact policy App.tsx wires to the
// real window), and routes are verified by static rendering. Interactive
// browser behaviour (real Back/Forward, real scrolling) is not claimed
// from these tests alone.

function fakeScrollEnvironment() {
  const calls: Array<[number, number]> = [];
  const scrolledIntoView: string[] = [];
  let scrollY = 0;
  let listener: (() => void) | null = null;
  const env: ScrollEnvironment = {
    scrollTo: (x, y) => { calls.push([x, y]); scrollY = y; },
    getScrollY: () => scrollY,
    findElementById: (id) => (id === 'faq'
      ? { scrollIntoView: () => { scrolledIntoView.push(id); } }
      : null),
    addScrollListener: (callback) => {
      listener = callback;
      return () => { listener = null; };
    },
  };
  return {
    env,
    calls,
    scrolledIntoView,
    /** Simulate the applicant scrolling the current page to y. */
    userScrollsTo(y: number) {
      scrollY = y;
      listener?.();
    },
  };
}

describe('scroll management (D1)', () => {
  it('scrolls to the top on forward navigation to a new route', () => {
    const fake = fakeScrollEnvironment();
    const manager = createScrollManager(fake.env);
    manager.start();
    manager.onNavigate({ key: 'a', hash: '' }, 'POP'); // first load
    fake.userScrollsTo(900);
    manager.onNavigate({ key: 'b', hash: '' }, 'PUSH');
    expect(fake.calls[fake.calls.length - 1]).toEqual([0, 0]);
  });

  it('restores the previous scroll position on Back and Forward', () => {
    const fake = fakeScrollEnvironment();
    const manager = createScrollManager(fake.env);
    manager.start();
    manager.onNavigate({ key: 'category', hash: '' }, 'POP');
    fake.userScrollsTo(900); // applicant scrolls the category listing
    manager.onNavigate({ key: 'exam', hash: '' }, 'PUSH');
    expect(fake.calls[fake.calls.length - 1]).toEqual([0, 0]);
    fake.userScrollsTo(300); // applicant scrolls the exam page
    manager.onNavigate({ key: 'category', hash: '' }, 'POP'); // Back
    expect(fake.calls[fake.calls.length - 1]).toEqual([0, 900]);
    manager.onNavigate({ key: 'exam', hash: '' }, 'POP'); // Forward
    expect(fake.calls[fake.calls.length - 1]).toEqual([0, 300]);
  });

  it('scrolls the hash target into view for /#faq instead of the top', () => {
    const fake = fakeScrollEnvironment();
    const manager = createScrollManager(fake.env);
    manager.start();
    manager.onNavigate({ key: 'exam', hash: '' }, 'POP');
    manager.onNavigate({ key: 'home', hash: '#faq' }, 'PUSH');
    expect(fake.scrolledIntoView).toEqual(['faq']);
  });

  it('honours a hash on first load and falls back to the top for a missing target', () => {
    const fake = fakeScrollEnvironment();
    const manager = createScrollManager(fake.env);
    manager.start();
    manager.onNavigate({ key: 'home', hash: '#faq' }, 'POP'); // direct visit to /#faq
    expect(fake.scrolledIntoView).toEqual(['faq']);
    manager.onNavigate({ key: 'other', hash: '#does-not-exist' }, 'PUSH');
    expect(fake.calls[fake.calls.length - 1]).toEqual([0, 0]);
  });
});

describe('exam page titles (D5)', () => {
  it('gives all 19 profiles distinct titles naming the exam, on canonical and historic URLs', () => {
    const titles = new Set<string>();
    for (const entry of EXAM_PROFILE_ENTRIES) {
      const expected = `${entry.examName} Documents — Requirements & Preparation — Exam Document Toolkit`;
      expect(titleForPath(`/exams/${entry.slug}`)).toBe(expected);
      expect(titleForPath(`/exams/${entry.slug}/requirements`)).toBe(expected);
      expect(titleForPath(`/exams/${entry.slug}/prepare`)).toBe(expected);
      titles.add(expected);
    }
    expect(titles.size).toBe(19);
  });

  it('preserves titles for other pages and names categories and not-found', () => {
    expect(titleForPath('/')).toContain('Prepare Documents for Supported Exams');
    expect(titleForPath('/exams')).toBe('Examinations — Exam Document Toolkit');
    expect(titleForPath('/exams/neet')).toBe('NEET — Exam Document Toolkit');
    expect(titleForPath('/tools/photo')).toBe('Photo Resizer — Exam Document Toolkit');
    expect(titleForPath('/privacy')).toBe('Privacy — Exam Document Toolkit');
    expect(titleForPath('/exams/category/ssc')).toBe('SSC Examinations — Exam Document Toolkit');
    expect(titleForPath('/exams/category/banking')).toBe('Banking Examinations — Exam Document Toolkit');
    // Labels already ending in "Exams" must not gain "Examinations".
    expect(titleForPath('/exams/category/other-government-exams'))
      .toBe('Other Government Exams — Exam Document Toolkit');
    expect(titleForPath('/exams/category/other-entrance-exams'))
      .toBe('Other Entrance Exams — Exam Document Toolkit');
    expect(titleForPath('/exams/no-such-exam')).toBe('Page Not Found — Exam Document Toolkit');
    expect(titleForPath('/totally/unknown')).toBe('Page Not Found — Exam Document Toolkit');
  });
});

function renderRoute(path: string): string {
  return renderToStaticMarkup(
    <StaticRouter location={path}><AppRoutes /></StaticRouter>,
  );
}

describe('unknown URL handling (D2)', () => {
  it('shows a not-found page with a link to /exams instead of the homepage', () => {
    for (const path of ['/exams/no-such-exam', '/totally/unknown', '/exams/ssc-cgl/typo']) {
      const html = renderRoute(path);
      expect(html).toContain('Page not found');
      expect(html).toContain('href="/exams"');
      expect(html).not.toContain('Prepare Documents for Supported Exams');
    }
  });
});

describe('existing valid routes still resolve (D2 guard)', () => {
  it('renders home, directory, a category listing and the NEET waiting page', () => {
    expect(renderRoute('/')).toContain('Prepare Documents for Supported Exams');
    expect(renderRoute('/exams')).toContain('Select an examination category');
    const ssc = renderRoute('/exams/category/ssc');
    expect(ssc).toContain('SSC CGL');
    expect(ssc).toContain('href="/exams/ssc-cgl"');
    expect(renderRoute('/exams/neet')).toContain('NEET');
  });

  it('matches profile routes to the profile page, not the not-found page', () => {
    // ExamProfilePage is lazy-loaded, so static rendering shows the route
    // fallback; the page content itself is covered by the profile page
    // tests. What matters here: the route matched, for canonical and
    // historic URLs alike.
    for (const entry of EXAM_PROFILE_ENTRIES) {
      for (const suffix of ['', '/requirements', '/prepare']) {
        const html = renderRoute(`/exams/${entry.slug}${suffix}`);
        expect(html).not.toContain('Page not found');
      }
    }
  });

  it('keeps redirect routes matched (they navigate on mount, never not-found)', () => {
    // <Navigate> performs the redirect in an effect, which static
    // rendering does not run; assert these paths match a redirect route
    // rather than falling through to the not-found page.
    for (const path of ['/exams/category/jee', '/exams/category/neet', '/exams/legacy']) {
      const html = renderRoute(path);
      expect(html).not.toContain('Page not found');
      expect(html).not.toContain('Prepare Documents for Supported Exams');
    }
  });
});

describe('empty Other Entrance Exams category (D6)', () => {
  it('is muted with a "No checklists yet" line on home and directory, still linked', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    expect(home.split('No checklists yet').length - 1).toBe(1);
    expect(home).toContain('href="/exams/category/other-entrance-exams"');
    const directory = renderToStaticMarkup(
      <StaticRouter location="/exams"><ExamDirectory /></StaticRouter>,
    );
    expect(directory.split('No checklists yet').length - 1).toBe(1);
    expect(directory).toContain('href="/exams/category/other-entrance-exams"');
  });

  it('keeps the honest availability page behind the card', () => {
    const html = renderRoute('/exams/category/other-entrance-exams');
    expect(html).toContain('Exam checklists are currently unavailable here');
  });
});

describe('unknown-category heading (D7)', () => {
  it('says the category was not found and keeps the directory recovery link', () => {
    const html = renderRoute('/exams/category/no-such-category');
    expect(html).toContain('Examination category not found');
    expect(html).toContain('This examination category was not found');
    expect(html).toContain('href="/exams"');
    expect(html).not.toContain('Select an examination category');
  });
});
