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

  it('shows the NEET heading, the not-published notice and the tools button', () => {
    expect(html).toContain('>NEET</h1>');
    expect(html).toContain('Document requirements for NEET UG 2027 are not yet confirmed in an official NTA bulletin.');
    expect(html).not.toContain('from the official NTA bulletin');
    expect(html).toContain('The official NEET UG 2027 bulletin is not published yet.');
    expect(html).toContain('When NTA publishes it, the exact document requirements will appear here.');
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
