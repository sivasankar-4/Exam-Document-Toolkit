import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import Home from './Home';

const html = renderToStaticMarkup(
  <StaticRouter location="/">
    <Home />
  </StaticRouter>,
);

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
