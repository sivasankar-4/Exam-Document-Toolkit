import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes, StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ExamDirectory, { EXAM_CATEGORIES, examCategoryPath } from './ExamDirectory';
import Home from './Home';

describe('public category navigation without notification fallback', () => {
  it('uses the same nine distinct category destinations from home and the directory', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    const index = renderToStaticMarkup(<StaticRouter location="/exams"><ExamDirectory /></StaticRouter>);
    expect(new Set(EXAM_CATEGORIES.map(({ slug }) => slug)).size).toBe(9);
    for (const { slug } of EXAM_CATEGORIES) {
      const link = 'href="' + examCategoryPath(slug) + '"';
      expect(home).toContain(link);
      expect(index).toContain(link);
    }
    for (const markup of [home, index]) {
      expect(markup).not.toMatch(/href="\/(notifications|recruitments|exams\/legacy)/);
      expect(markup).not.toContain('Popular examinations');
    }
  });

  it('shows a selected category, official source, and available fallback tools', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams/category/neet">
      <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
    </StaticRouter>);
    expect(html).toContain('>NEET</h1>');
    expect(html).toContain('Exam checklists are currently unavailable');
    expect(html).toContain('https://neet.nta.nic.in/');
    expect(html).toContain('href="/tools"');
    expect(html).not.toContain('/notifications/');
  });

  it('opens the JEE category with a direct card link to the combined page and no unavailable message', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams/category/jee">
      <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
    </StaticRouter>);
    expect(html).toContain('href="/exams/jee-main"');
    expect(html).not.toContain('Exam checklists are currently unavailable');
    expect(html).not.toContain('View JEE Main document requirements');
  });

  it('does not present an unknown category as a supported checklist', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams/category/unknown">
      <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
    </StaticRouter>);
    expect(html).toContain('This examination category was not found');
    expect(html).toContain('href="/exams"');
  });
});
