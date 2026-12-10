import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { downloadAllZip } from './ExamProfilePage';
import ThankYouPage, { SHARE_TEXT, shareTargets } from './ThankYouPage';

describe('Thank-you page (owner, 2026-12-08)', () => {
  const html = renderToStaticMarkup(
    <StaticRouter location="/thank-you">
      <ThankYouPage />
    </StaticRouter>,
  );

  it('thanks the applicant, with exactly one emoji on the page', () => {
    expect(html).toContain('Thank you for using Exam Document Toolkit');
    expect(html).not.toContain('Your documents are ready');
    expect(html.split('☺️').length - 1).toBe(1);
  });

  it('offers sharing: Web Share button, WhatsApp / Telegram / X links and Copy Link', () => {
    expect(html).toContain('Share with your friends');
    expect(html).toContain('>Share<');
    expect(html).toContain('https://wa.me/?text=');
    expect(html).toContain('https://t.me/share/url?url=');
    expect(html).toContain('https://x.com/intent/tweet?text=');
    expect(html).toContain('Copy Link');
  });

  it('links back to the examinations list', () => {
    expect(html).toContain('href="/exams"');
    expect(html).toContain('Prepare documents for another exam');
  });
});

describe('Checklist report (owner, 2026-12-08)', () => {
  const checklist = {
    examLabel: 'JEE Main 2027',
    rows: [
      { label: 'Photograph', done: true },
      { label: 'Signature', done: true },
      { label: 'Class 10 certificate', done: false },
    ],
  };
  const withReport = renderToStaticMarkup(
    <StaticRouter location="/thank-you">
      <ThankYouPage checklist={checklist} />
    </StaticRouter>,
  );

  it('shows one row per required document — downloaded Done, the rest Pending', () => {
    expect(withReport).toContain('Your JEE Main 2027 checklist');
    expect(withReport).toContain('Only ready files are included in the ZIP.');
    expect(withReport).toContain('Required documents marked Pending below are not included.');
    expect(withReport).toContain('✓ Photograph — Done');
    expect(withReport).toContain('✓ Signature — Done');
    expect(withReport).toContain('✕ Class 10 certificate — Pending');
  });

  it('states that ready files are included when all required documents are ready', () => {
    const complete = renderToStaticMarkup(
      <StaticRouter location="/thank-you">
        <ThankYouPage checklist={{
          examLabel: 'JEE Main 2027',
          rows: [{ label: 'Photograph', done: true }, { label: 'Signature', done: true }],
        }} />
      </StaticRouter>,
    );
    expect(complete).toContain('Only ready files are included in the ZIP.');
    expect(complete).not.toContain('Required documents marked Pending below are not included.');
    expect(complete).toContain('✓ Photograph — Done');
    expect(complete).toContain('✓ Signature — Done');
  });

  it('keeps the thank-you heading and share buttons alongside the report', () => {
    expect(withReport).toContain('Thank you for using Exam Document Toolkit');
    expect(withReport).toContain('Share with your friends');
    expect(withReport.split('☺️').length - 1).toBe(1);
  });

  it('shows no report on a direct visit without checklist data', () => {
    const plain = renderToStaticMarkup(
      <StaticRouter location="/thank-you">
        <ThankYouPage checklist={null} />
      </StaticRouter>,
    );
    expect(plain).not.toContain('checklist');
    expect(plain).not.toContain('— Pending');
    expect(plain).not.toContain('— Done');
    expect(plain).not.toContain('Only ready files are included in the ZIP.');
  });
});

describe('share targets', () => {
  const targets = shareTargets('https://example.test/');

  it('builds every fallback link from the given site URL', () => {
    const encoded = encodeURIComponent('https://example.test/');
    expect(targets.whatsapp).toContain(encoded);
    expect(targets.telegram).toContain(`url=${encoded}`);
    expect(targets.x).toContain(`url=${encoded}`);
  });

  it('invites friends to prepare their exam documents', () => {
    expect(SHARE_TEXT).toContain('exam documents');
    expect(decodeURIComponent(targets.whatsapp)).toContain(SHARE_TEXT);
  });
});

describe('Download All flow — thank-you navigation behaviour', () => {
  it('saves the ZIP first and only then goes to the thank-you page', async () => {
    const calls: string[] = [];
    const ok = await downloadAllZip({
      buildZip: async () => {
        calls.push('build');
        return new Blob(['zip']);
      },
      save: () => {
        calls.push('save');
      },
      fileName: 'exam-documents.zip',
      onSuccess: () => {
        calls.push('thank-you');
      },
      onFailure: () => {
        calls.push('failure');
      },
    });
    expect(ok).toBe(true);
    expect(calls).toEqual(['build', 'save', 'thank-you']);
  });

  it('never shows the thank-you page when the ZIP build fails', async () => {
    const calls: string[] = [];
    const ok = await downloadAllZip({
      buildZip: async () => {
        throw new Error('Checklist files are not ready');
      },
      save: () => {
        calls.push('save');
      },
      fileName: 'exam-documents.zip',
      onSuccess: () => {
        calls.push('thank-you');
      },
      onFailure: () => {
        calls.push('failure');
      },
    });
    expect(ok).toBe(false);
    expect(calls).toEqual(['failure']);
  });
});
