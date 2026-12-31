// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes, StaticRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { EXAM_PROFILE_META } from '../modelB/profileMeta';
import Home from './Home';
import { TOOLS } from './toolCards';

const html = renderToStaticMarkup(
  <StaticRouter location="/">
    <Home />
  </StaticRouter>,
);

it('keeps all six cards in More document tools even when shortcuts are present', () => {
  const page = new DOMParser().parseFromString(html, 'text/html');
  const section = page.querySelector('section[aria-labelledby="home-tools"]')!;
  expect(section.querySelector('h2')?.textContent).toBe('More document tools');
  const cards = [...section.querySelectorAll('a.card')];
  expect(cards.map(card => card.getAttribute('href'))).toEqual([
    '/tools/photo', '/tools/signature', '/tools/thumb', '/tools/declaration', '/tools/pdf', '/tools/custom',
  ]);
  cards.forEach((card, i) => {
    expect(card.querySelector('svg')).not.toBeNull();
    expect([...card.querySelectorAll('p')].map(p => p.textContent)).toEqual([TOOLS[i].title, TOOLS[i].text]);
  });
  const hero = page.querySelector('h1')!.closest('section')!;
  expect([...hero.querySelectorAll('a[href^="/tools/"]')].map(link => link.getAttribute('href'))).toEqual([
    '/tools/photo', '/tools/signature', '/tools/pdf',
  ]);
});

it('finds published exams locally, handles empty and ambiguous results, and opens one exact match', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    act(() => root.render(<MemoryRouter><Routes>
      <Route path="/" element={<Home />} />
      <Route path="/exams/ssc-cgl" element={<h1>Selected CGL</h1>} />
    </Routes></MemoryRouter>));
    const input = container.querySelector<HTMLInputElement>('input[type=search]')!;
    const search = (term: string) => act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, term);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const key = (key: string) => act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    });
    const results = () => [...container.querySelectorAll('[role=search] li a')].map(link => link.getAttribute('href'));
    for (const { slug } of EXAM_PROFILE_META) {
      search(slug);
      expect(results()).toContain('/exams/' + slug);
    }
    search('ssc');
    key('Enter');
    expect(results().length).toBeGreaterThan(1);
    key('Escape');
    expect(input.value).toBe('');
    expect(results()).toEqual([]);
    search('NEET');
    expect(container.querySelector('[role=status]')?.textContent).toContain('No matching checklist');
    search('  Ssc  cGl ');
    expect(results()).toEqual(['/exams/ssc-cgl']);
    key('Enter');
    expect(container.textContent).toBe('Selected CGL');
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

describe('Home privacy wording', () => {
  it('explains failed checks, draft retention and conflicting notices', () => {
    expect(html).toContain('Check the failed row');
    expect(html).toContain('30 days after the last save');
    expect(html).toContain('Delete all drafts');
    expect(html).toContain('Follow the latest official notice');
  });
  it('limits the local-processing claim to applicant files and explains draft storage', () => {
    expect(html).toContain('Application files are processed on this device.');
    expect(html).toContain('Are files I prepare for my application uploaded?');
    expect(html).toContain('If you save a draft, its files and checklist confirmations are stored in this browser on this device.');
    expect(html).not.toContain('Your documents never leave your device.');
  });
});

describe('Home exam coverage wording', () => {
  it('places the category cards directly after the Examination categories heading', () => {
    expect(html).toMatch(/<h2 id="home-categories"[^>]*>Examination categories<\/h2>\s*<div[^>]*>\s*<a /);
    expect(html).not.toContain('Choose a category to see which exam checklists are available.');
    expect(html).not.toContain('Not every exam in a category is supported.');
    expect(html).toContain('For supported exams, see the document checklist on one page.');
    expect(html).not.toContain('See the documents your exam requires on one page.');
  });
});
