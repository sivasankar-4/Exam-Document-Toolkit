import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import NeetPage from './NeetPage';

describe('NEET page — honest waiting state (NEET UG 2027 bulletin not yet published)', () => {
  const html = renderToStaticMarkup(
    <StaticRouter location="/exams/neet">
      <NeetPage />
    </StaticRouter>,
  );

  it('shows the NEET heading, the dated verification status and the tools button', () => {
    expect(html).toContain('>NEET</h1>');
    expect(html).toContain('Check the official website for updates.');
    expect(html).not.toContain('from the official NTA bulletin');
    expect(html).toContain('NEET UG 2027 requirements are unverified. Our last check was on 7 December 2026.');
    expect(html).toContain('Requirements will appear here after verification.');
    // The Independent document tools button lives at the top of the exam page.
    expect(html).toContain('href="/tools"');
    expect(html).toContain('Independent document tools');
  });

  it('links to the official NEET website', () => {
    expect(html).toContain('href="https://neet.nta.nic.in/"');
    expect(html).toContain('Official NEET website');
  });

  it('contains no document requirements, sizes or preparation UI', () => {
    expect(html).not.toContain('Prepare these documents');
    expect(html).not.toContain('Files to upload');
    expect(html).not.toContain('documents ready');
    expect(html).not.toContain('Download All');
    // No size ranges or pixel dimensions from any cycle may appear.
    expect(html).not.toMatch(/\d+\s*[–-]\s*\d+\s*(?:kB|KB|MB)/);
    expect(html).not.toMatch(/\d+\s*[×x]\s*\d+\s*px/i);
  });
});
