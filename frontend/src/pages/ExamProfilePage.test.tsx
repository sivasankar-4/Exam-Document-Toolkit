// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, StaticRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileEntryForSlug } from '../modelB/profiles';
import ExamProfilePage, { downloadButtonLabel } from './ExamProfilePage';

let container: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
});

afterEach(async () => {
  const currentRoot = root;
  root = undefined;
  if (currentRoot) await act(async () => currentRoot.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function renderJeeProfile() {
  const entry = profileEntryForSlug('jee-main');
  if (!entry) throw new Error('Missing registry entry: jee-main');
  const profileRoot = createRoot(container);
  root = profileRoot;
  await act(async () => {
    profileRoot.render(
      <MemoryRouter>
        <ExamProfilePage entry={entry} />
      </MemoryRouter>,
    );
  });
}

describe('Download button wording (owner, 2026-12-08 — the button states the count)', () => {
  it('keeps the plain label while nothing is ready', () => {
    expect(downloadButtonLabel(0, false)).toBe('Download ready documents');
  });

  it('offers only the ready documents on a partial download', () => {
    expect(downloadButtonLabel(1, false, 'image/jpeg')).toBe('Download 1 ready document (JPG)');
    expect(downloadButtonLabel(1, true, 'image/png')).toBe('Download 1 ready document (PNG)');
    expect(downloadButtonLabel(1, true, 'application/pdf')).toBe('Download 1 ready document (PDF)');
    expect(downloadButtonLabel(3, false)).toBe('Download 3 ready documents (ZIP)');
  });

  it('says "all" once every required document is ready', () => {
    expect(downloadButtonLabel(4, true)).toBe('Download all 4 documents (ZIP)');
  });
});

describe('IBPS PO combined page — thumb impression and declaration tool links', () => {
  const entry = profileEntryForSlug('ibps-po');
  if (!entry) throw new Error('Missing registry entry: ibps-po');
  const html = renderToStaticMarkup(
    <StaticRouter location="/exams/ibps-po"><ExamProfilePage entry={entry} /></StaticRouter>,
  );

  it('links the thumb-impression card to the Thumb Impression Resizer with the printed range pre-set', () => {
    // IBPS CRP PO/MT-XVI Annexure III: left thumb impression, 20 KB – 50 KB.
    expect(html).toContain('/tools/thumb?preset=ibps-po-crp-xvi&amp;minKb=20&amp;maxKb=50');
    expect(html).toContain('Open Thumb Impression Resizer');
  });

  it('links the handwritten-declaration card to the Declaration Resizer with the printed range pre-set', () => {
    // IBPS CRP PO/MT-XVI Annexure III: hand-written declaration, 50 KB – 100 KB.
    expect(html).toContain('/tools/declaration?preset=ibps-po-crp-xvi&amp;minKb=50&amp;maxKb=100');
    expect(html).toContain('Open Declaration Resizer');
  });
  it('separates multiline guidance from the prescribed declaration', () => {
    expect(html.match(/Write clearly in English/g)).toHaveLength(1);
    expect(html).toMatch(/Write clearly in English[^<]+<\/p>.*?Open Declaration Resizer.*?<details[^>]*>.*?Printed size guidance: 800 x 400 pixels.*?<blockquote/s);
    expect(html).toMatch(/<blockquote[^>]*>“I/);
    expect(html).toContain('application form is correct, true and valid.');
    expect(html).toContain('Candidates who cannot write may get the text typed');

  });
});

describe('Combined exam page — More document tools button at the top', () => {
  const entry = profileEntryForSlug('jee-main');
  if (!entry) throw new Error('Missing registry entry: jee-main');
  const html = renderToStaticMarkup(
    <StaticRouter location="/exams/jee-main"><ExamProfilePage entry={entry} /></StaticRouter>,
  );

  it('renders one "More document tools" button linking to /tools', () => {
    expect(html).toContain('href="/tools"');
    expect(html.split('More document tools')).toHaveLength(2);
    expect(html).toMatch(/<a[^>]*class="btn-primary"[^>]*href="\/tools"[^>]*>More document tools<\/a>/);
  });

  it('places the button at the top right of the header, before "Prepare these documents"', () => {
    const buttonAt = html.indexOf('More document tools');
    // The header is a flex row: title/purpose/progress on the left, the
    // button right-aligned at the top (owner clarification, 2026-12-07).
    const headerAt = html.indexOf('flex flex-wrap items-start justify-between');
    expect(headerAt).toBeGreaterThanOrEqual(0);
    expect(headerAt).toBeLessThan(buttonAt);
    expect(html.indexOf('checklist items ready')).toBeLessThan(buttonAt);
    expect(buttonAt).toBeLessThan(html.indexOf('Prepare these documents'));
  });

  it('uses sticky positioning by default with a responsive fallback for Save Draft (MOB-005)', () => {
    expect(html).toContain('class="exam-actions sticky bottom-0');
    expect(html).not.toContain('lg:sticky');
    expect(html).toContain('space-y-4 pb-0 lg:pb-24');
  });

  it('keeps the byte-size warning and explains what file checks can and cannot confirm', () => {
    expect(html).not.toContain('NTA does not say whether 1 kB means 1,000 or 1,024 bytes.'); // owner: removed from page 2026-12-12
    expect(html).not.toContain('We count 1 kB as 1,000 bytes.');
    expect(html).not.toContain('We check the file type, whether it can be read, and its size');
    expect(html).not.toContain('Passing these checks does not guarantee NTA will accept the file.');
  });

  it('keeps exact file requirements before upload; full instructions live in Details (owner mobile simplification 2026-12-12)', () => {
    const photoInstructionsAt = html.indexOf('Use a recent colour photograph with a white background.');
    const photoPickerAt = html.indexOf('Choose your file');
    const sizeRequirementAt = html.indexOf('JPG/JPEG · 10–200 KB');
    const byteWarningAt = html.indexOf('NTA does not say whether 1 kB');
    const checkNoteAt = html.indexOf('Passing these checks does not guarantee NTA will accept the file.');
    const fileInputAt = html.indexOf('class="file-picker-input sr-only" type="file"'); // native input hidden; label button is the picker (A11Y-001 pairing)
    expect(photoInstructionsAt).toBeGreaterThanOrEqual(0);
    expect(photoInstructionsAt).toBeLessThan(photoPickerAt); // one-line summary; full text in Details
    expect(sizeRequirementAt).toBeGreaterThanOrEqual(0);
    expect(sizeRequirementAt).toBeLessThan(fileInputAt);
    expect(byteWarningAt).toBe(-1); // removed from page
    expect(checkNoteAt).toBe(-1); // removed from page
    expect(html.indexOf('Files are processed in this browser, not uploaded.')).toBeLessThan(photoPickerAt);
  });

  it('keeps full instructions accessible in Details, not dominating the card', () => {
    const class10InstructionsAt = html.indexOf('Choose one legible PDF.');
    const class10CardAt = html.indexOf('Class 10 or equivalent certificate OR marksheet');
    const class10PickerAt = html.indexOf('Choose your file', class10CardAt);
    expect(class10InstructionsAt).toBeGreaterThan(class10CardAt);
    expect(class10InstructionsAt).toBeLessThan(class10PickerAt); // one-line summary
    expect(html).toContain('NRIs using an Indian passport');
    const portalInstructionsAt = html.indexOf('This is separate from the scanned photograph.');
    const portalCheckAt = html.indexOf('I completed this step on the official website');
    expect(portalInstructionsAt).toBeGreaterThanOrEqual(0);
    expect(portalInstructionsAt).toBeLessThan(portalCheckAt); // complete instruction before confirmation
    expect(html.indexOf('Enter reservation category details on the NTA portal'))
      .toBeLessThan(html.indexOf('Are you claiming a reservation category'));
    expect(html.indexOf('Passing these checks does not guarantee NTA will accept the file.')).toBe(-1);
  });
});

describe('Exam checklist confirmations', () => {
  it('updates a document confirmation after selecting a file that passes checks', async () => {
    // LIVE-003: the box stays disabled until the file passes its
    // mandatory checks, so this uses a valid in-range JPEG and waits
    // for validation, with image decoding stubbed like the upload tests.
    if (typeof Blob.prototype.arrayBuffer !== 'function') {
      Blob.prototype.arrayBuffer = function arrayBuffer(this: Blob) {
        return new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.onerror = () => reject(reader.error);
          reader.readAsArrayBuffer(this);
        });
      };
    }
    vi.stubGlobal('createImageBitmap', async () => ({ width: 413, height: 531, close() {} }));
    await renderJeeProfile();
    const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]');
    if (!fileInput) throw new Error('Photo file input was not rendered.');

    const data = new Uint8Array(50_000);
    data.set([0xff, 0xd8, 0xff, 0xe0]);
    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [new File([data], 'photo.jpg', { type: 'image/jpeg' })],
    });
    await act(async () => {
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 60));
      for (let i = 0; i < 100 && container.textContent?.includes('Checking your file…'); i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    const confirmation = container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (!confirmation) throw new Error('Photo confirmation was not rendered.');
    expect(confirmation.disabled).toBe(false);

    await act(async () => confirmation.click());

    expect(confirmation.checked).toBe(true);
    expect(container.querySelector('h1')?.textContent).toBe('Prepare your JEE Main documents');
  });

  it('updates an official-portal confirmation', async () => {
    await renderJeeProfile();
    const confirmation = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'))
      .find((checkbox) => checkbox.parentElement?.textContent?.includes(
        'I completed this step on the official website (not checked here)',
      ));
    if (!confirmation) throw new Error('Official-portal confirmation was not rendered.');

    await act(async () => confirmation.click());

    expect(confirmation.checked).toBe(true);
    expect(container.querySelector('h1')?.textContent).toBe('Prepare your JEE Main documents');
  });
});

describe('SSC CHSL combined page — wired 2026-12-07 from the official notice', () => {
  const entry = profileEntryForSlug('ssc-chsl');
  if (!entry) throw new Error('Missing registry entry: ssc-chsl');
  const html = renderToStaticMarkup(
    <StaticRouter location="/exams/ssc-chsl"><ExamProfilePage entry={entry} /></StaticRouter>,
  );

  it('keeps requirements and source links in the preparation cards without a duplicate list', () => {
    expect(html).toContain('Prepare your SSC CHSL 2026 documents');
    expect(html).toContain('10 to 20 KB');
    expect(html).toContain('Official source');
    expect(html).not.toContain('Files to upload with your application');
  });

  it('shows the printed signature spec and the portal-only live photo step', () => {
    expect(html).toContain('10 to 20 KB');
    expect(html).toContain('Capture your live photograph on the SSC portal');
    expect(html).toContain('Use a webcam or mobile device in the application module.');
    expect(html).toContain('Photographing an existing photo will lead to rejection.');
  });
});
