import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes, StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ExamDirectory, { EXAM_CATEGORIES, examCategoryHref } from './ExamDirectory';
import Home from './Home';

describe('homepage hero (owner fixes 2026-12-07)', () => {
  it('uses the new headline and renders exactly one Find My Examination button', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    expect(home).toContain('Every Exam Document, Ready in Minutes.');
    expect(home).not.toContain('Without the Hassle');
    // The header CTA was removed as a duplicate; the hero CTA is the only one.
    expect(home.split('Find My Examination').length - 1).toBe(1);
  });
});

describe('public category navigation without notification fallback', () => {
  it('uses the same nine distinct category destinations from home and the directory', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    const index = renderToStaticMarkup(<StaticRouter location="/exams"><ExamDirectory /></StaticRouter>);
    expect(new Set(EXAM_CATEGORIES.map(({ slug }) => slug)).size).toBe(9);
    for (const { slug } of EXAM_CATEGORIES) {
      const link = 'href="' + examCategoryHref(slug) + '"';
      expect(home).toContain(link);
      expect(index).toContain(link);
    }
    // Owner decision 2026-12-07: the JEE card never links to its category
    // path — it goes straight to the JEE Main page (see examCategoryHref).
    for (const markup of [home, index]) {
      expect(markup).not.toContain('href="/exams/category/jee"');
    }
    for (const markup of [home, index]) {
      expect(markup).not.toMatch(/href="\/(notifications|recruitments|exams\/legacy)/);
      expect(markup).not.toContain('Popular examinations');
    }
  });

  it('shows a selected category and its official source, with no tools button (it lives on the exam page)', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams/category/neet">
      <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
    </StaticRouter>);
    expect(html).toContain('>NEET</h1>');
    expect(html).toContain('Exam checklists are currently unavailable');
    expect(html).toContain('https://neet.nta.nic.in/');
    // Owner decision 2026-12-07: the "Independent document tools" button
    // moved from the category page to the top of the exam page.
    expect(html).not.toContain('href="/tools"');
    expect(html).not.toContain('Independent document tools');
    expect(html).not.toContain('/notifications/');
  });

  it('links the JEE category card straight to the JEE Main page, with no category step', () => {
    // Owner decision 2026-12-07: JEE is one exam with one page — the card
    // links directly to /exams/jee-main, and /exams/category/jee itself
    // redirects there in App.tsx, so there is no JEE category page to open.
    const index = renderToStaticMarkup(<StaticRouter location="/exams"><ExamDirectory /></StaticRouter>);
    expect(index).toContain('href="/exams/jee-main"');
    expect(index).not.toContain('href="/exams/category/jee"');
    expect(index).not.toContain('View JEE Main document requirements');
  });

  it('links the NEET category card straight to the NEET page, with no category step', () => {
    // Owner decision 2026-12-07: NEET is one exam with no sub-examinations —
    // the card links directly to /exams/neet, and /exams/category/neet itself
    // redirects there in App.tsx, so there is no NEET category page to open.
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    const index = renderToStaticMarkup(<StaticRouter location="/exams"><ExamDirectory /></StaticRouter>);
    for (const markup of [home, index]) {
      expect(markup).toContain('href="/exams/neet"');
      expect(markup).not.toContain('href="/exams/category/neet"');
    }
  });

  it('does not present an unknown category as a supported checklist', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams/category/unknown">
      <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
    </StaticRouter>);
    expect(html).toContain('This examination category was not found');
    expect(html).toContain('href="/exams"');
  });
});

describe('category cards — small pictogram, big label (owner correction, 2026-12-07)', () => {
  it('renders the standard small tile (no large tile) with a text-lg bold label on home and directory', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    const index = renderToStaticMarkup(<StaticRouter location="/exams"><ExamDirectory /></StaticRouter>);
    for (const markup of [home, index]) {
      expect(markup).toContain('tool-icon-tile');
      expect(markup).not.toContain('tool-icon-tile-lg');
      expect(markup).toContain('text-lg font-bold');
      expect(markup).not.toContain('text-xl font-bold');
    }
  });

  it('draws the JEE pictogram as a flask, not the old atom ellipses', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    expect(home).not.toContain('<ellipse');
    // Flask: rim line + neck/shoulder outline path from the redrawn JeeIcon.
    expect(home).toContain('M16 5h16');
    expect(home).toContain('M20 5v10.5L10.8 39');
  });
});

describe('SSC category page — all nine SSC exams (2026-12-07)', () => {
  const html = renderToStaticMarkup(<StaticRouter location="/exams/category/ssc">
    <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
  </StaticRouter>);

  it('lists the seven researched SSC exams, each linking to its own page', () => {
    for (const slug of ['ssc-cgl', 'ssc-chsl', 'ssc-selection-post', 'ssc-stenographer', 'ssc-je', 'ssc-jht', 'ssc-cpo']) {
      expect(html).toContain('href="/exams/' + slug + '"');
    }
  });

  it('names MTS & Havaldar and GD Constable as not yet published — no page, no specs', () => {
    expect(html).toContain('SSC MTS &amp; Havaldar 2026');
    expect(html).toContain('SSC GD Constable 2027');
    expect(html).toContain('The official notification has not been published yet');
    // The pending cards must not route anywhere or carry invented specs.
    expect(html).not.toContain('href="/exams/ssc-mts"');
    expect(html).not.toContain('href="/exams/ssc-gd-constable"');
    const gdCard = html.slice(html.indexOf('SSC GD Constable 2027'));
    expect(gdCard.slice(0, gdCard.indexOf('</div>'))).not.toContain('KB');
  });
});
