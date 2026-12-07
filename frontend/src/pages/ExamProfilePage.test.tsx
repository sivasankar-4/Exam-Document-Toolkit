import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { profileEntryForSlug } from '../modelB/profiles';
import ExamProfilePage from './ExamProfilePage';

describe('IBPS PO combined page — thumb impression and declaration tool links', () => {
  const entry = profileEntryForSlug('ibps-po');
  if (!entry) throw new Error('Missing registry entry: ibps-po');
  const html = renderToStaticMarkup(
    <StaticRouter location="/exams/ibps-po"><ExamProfilePage entry={entry} /></StaticRouter>,
  );

  it('links the thumb-impression card to the Thumb Impression Maker with the printed range pre-set', () => {
    // IBPS CRP PO/MT-XVI Annexure III: left thumb impression, 20 KB – 50 KB.
    expect(html).toContain('/tools/thumb?preset=ibps-po-crp-xvi&amp;minKb=20&amp;maxKb=50');
    expect(html).toContain('Open Thumb Impression Maker');
  });

  it('links the handwritten-declaration card to the Declaration Maker with the printed range pre-set', () => {
    // IBPS CRP PO/MT-XVI Annexure III: hand-written declaration, 50 KB – 100 KB.
    expect(html).toContain('/tools/declaration?preset=ibps-po-crp-xvi&amp;minKb=50&amp;maxKb=100');
    expect(html).toContain('Open Declaration Maker');
  });
});

describe('Combined exam page — Independent document tools button at the top', () => {
  const entry = profileEntryForSlug('jee-main');
  if (!entry) throw new Error('Missing registry entry: jee-main');
  const html = renderToStaticMarkup(
    <StaticRouter location="/exams/jee-main"><ExamProfilePage entry={entry} /></StaticRouter>,
  );

  it('renders one "Independent document tools" button linking to /tools', () => {
    expect(html).toContain('href="/tools"');
    expect(html.split('Independent document tools')).toHaveLength(2);
    expect(html).toMatch(/<a[^>]*class="btn-secondary"[^>]*href="\/tools"[^>]*>Independent document tools<\/a>/);
  });

  it('places the button at the top right of the header, before "Prepare these documents"', () => {
    const buttonAt = html.indexOf('Independent document tools');
    // The header is a flex row: title/purpose/progress on the left, the
    // button right-aligned at the top (owner clarification, 2026-12-07).
    const headerAt = html.indexOf('flex flex-wrap items-start justify-between');
    expect(headerAt).toBeGreaterThanOrEqual(0);
    expect(headerAt).toBeLessThan(buttonAt);
    expect(html.indexOf('documents ready')).toBeLessThan(buttonAt);
    expect(buttonAt).toBeLessThan(html.indexOf('Prepare these documents'));
  });
});
