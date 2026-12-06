import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import draft from '../../../docs/jee-main-2027-session-1.draft.json';
import { JEE_MAIN_PROFILE, printedFormat, printedSizeRange } from '../modelB/jeeMainProfile';
import { confirmationKey, evaluateChecklist, validateDocument } from '../modelB/policy';
import JeeMainRequirements from './JeeMainRequirements';
import JeeMainWorkspace from './JeeMainWorkspace';

afterEach(() => vi.unstubAllGlobals());

describe('JEE Main 2027 Session 1 requirement data', () => {
  it('carries exactly the researched draft values — no invented bounds or dimensions', () => {
    expect(JEE_MAIN_PROFILE.scope).toEqual(draft.scope);
    expect(JEE_MAIN_PROFILE.rules).toHaveLength(draft.rules.length);
    const uploads = JEE_MAIN_PROFILE.rules.filter((rule) => rule.fulfillment !== 'OFFICIAL_PORTAL');
    const portal = JEE_MAIN_PROFILE.rules.filter((rule) => rule.fulfillment === 'OFFICIAL_PORTAL');
    expect(uploads).toHaveLength(6);
    expect(portal).toHaveLength(2);
    // Printed formats and size ranges match the research draft word for word.
    expect(uploads.map((rule) => printedFormat(rule)))
      .toEqual(draft.rules.slice(0, 6).map((rule) => rule.checks.find((c) => c.field === 'FORMAT')?.sourceValueText));
    expect(uploads.map((rule) => printedSizeRange(rule)))
      .toEqual(['10–200 kB', '10–100 kB', '50–300 kB', '50–300 kB', '50–300 kB', '50–300 kB']);
    for (const rule of JEE_MAIN_PROFILE.rules) {
      // Size checks stay UNRESOLVED with no numeric value: exact NTA byte
      // limits are not established, so nothing may be enforced or invented.
      const size = rule.checks.find((check) => check.field === 'FILE_BYTES');
      if (size) {
        expect(size.kind).toBe('UNRESOLVED');
        expect(size.value).toBeNull();
        expect(size.enforcement).toBe('MANDATORY');
      }
      // The research states no pixel dimensions for any JEE document.
      expect(rule.checks.some((check) => check.field === 'WIDTH_PX' || check.field === 'HEIGHT_PX')).toBe(false);
    }
    expect(JEE_MAIN_PROFILE.limitations.map((entry) => entry.issueKey)).toEqual(['jee-size-semantics']);
  });

  it('keeps Download All blocked even with valid files and confirmations (unresolved sizes)', async () => {
    vi.stubGlobal('createImageBitmap', async () => ({ width: 100, height: 200, close() {} }));
    const jpeg = new File([new Uint8Array([255, 216, 255, 224])], 'photo.jpg', { type: 'image/jpeg' });
    const photo = JEE_MAIN_PROFILE.rules.find((rule) => rule.documentKey === 'photo')!;
    const validation = await validateDocument(photo, jpeg);
    expect(validation.integrity).toBe('PASS');
    expect(validation.checks.format).toBe('PASS');
    const confirmations = { [confirmationKey('photo', 'document-review')]: true };
    const readiness = evaluateChecklist([photo], {}, { photo: jpeg }, { photo: validation }, confirmations);
    expect(readiness.ready).toBe(false);
    expect(readiness.rows[0].status).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    expect(readiness.eligibleFiles).toHaveLength(0);
  });
});

describe('JEE Main requirements page', () => {
  it('shows the exact published requirements with sources and the unresolved-size note', () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/exams/jee-main/requirements"><JeeMainRequirements /></StaticRouter>,
    );
    expect(html).toContain('JEE Main 2027 — documents you need');
    expect(html).toContain('10–200 kB');
    expect(html).toContain('10–100 kB');
    expect(html).toContain('50–300 kB');
    expect(html).toContain('JPG/JPEG');
    expect(html).toContain('NTA JEE Main 2027 Information Bulletin');
    expect(html).toContain('has not confirmed the exact byte limits');
    expect(html).toContain('Capture your live photograph on the NTA portal');
    expect(html).toContain('href="/exams/jee-main/prepare"');
  });
});

describe('JEE Main Prepare &amp; Download workspace', () => {
  it('renders one card per document, pre-set tool links, and a disabled Download All with the reason', () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/exams/jee-main/prepare"><JeeMainWorkspace /></StaticRouter>,
    );
    for (const rule of JEE_MAIN_PROFILE.rules) expect(html).toContain(rule.label);
    expect(html).toContain('/tools/photo?preset=jee-main-2027-session-1&amp;minKb=10&amp;maxKb=200');
    expect(html).toContain('/tools/signature?preset=jee-main-2027-session-1&amp;minKb=10&amp;maxKb=100');
    expect(html).toContain('Download All (ZIP)');
    expect(html).toContain('disabled=""');
    expect(html).toContain('Download All is not available for JEE Main yet');
    expect(html).toContain('Does your NTA application require a disability certificate or UDID card?');
  });
});
