import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { DAY_MS, type ExamDraft } from '../drafts/drafts';
import { DraftCard, requiredUploadKeys } from './MyDrafts';

const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

function jeeDraft(overrides: Partial<ExamDraft> = {}): ExamDraft {
  return {
    slug: 'jee-main',
    label: 'JEE Main 2027',
    savedAt: NOW - DAY_MS,
    files: {
      photo: { blob: new Blob(['x'], { type: 'image/jpeg' }), name: 'photo.jpg' },
      signature: { blob: new Blob(['y'], { type: 'image/jpeg' }), name: 'sign.jpg' },
    },
    confirmations: {},
    ...overrides,
  };
}

function renderCard(draft: ExamDraft) {
  return renderToStaticMarkup(
    <StaticRouter location="/drafts">
      <DraftCard draft={draft} now={NOW} onDelete={() => {}} />
    </StaticRouter>,
  );
}

describe('My Drafts cards (owner directions, 2026-12-08)', () => {
  it('counts only required upload documents for an exam — portal steps never count', () => {
    // JEE Main: photo, signature and the Class 10 document are required
    // uploads; the live photo is a portal step and is not in the list.
    expect(requiredUploadKeys('jee-main')).toEqual(['photo', 'signature', 'class10-evidence']);
    expect(requiredUploadKeys('no-such-exam')).toEqual([]);
  });

  it('shows the exam, progress, saved and expiry dates, Resume and Delete', () => {
    const html = renderCard(jeeDraft());
    expect(html).toContain('JEE Main 2027');
    expect(html).toContain('2 of 3 documents');
    expect(html).toContain('Saved 8 Dec 2026');
    expect(html).toContain('Expires 7 Jan 2027');
    expect(html).toContain('href="/exams/jee-main"');
    expect(html).toContain('Resume');
    expect(html).toContain('Delete');
    expect(html).not.toContain('save again to keep it');
  });

  it('warns when the draft is about to expire', () => {
    const html = renderCard(jeeDraft({ savedAt: NOW - 28 * DAY_MS }));
    expect(html).toContain('Expires in 2 days — save again to keep it.');
  });
});
