import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import draft from '../../../docs/jee-main-2027-session-1.draft.json';
import { JEE_MAIN_PROFILE, printedFormat, printedSizeRange, sizeBoundaryWarning } from '../modelB/jeeMainProfile';
import { buildReadyZip, confirmationKey, evaluateChecklist, validateDocument } from '../modelB/policy';
import { EXAM_PROFILE_ENTRIES, profileEntryForSlug } from '../modelB/profiles';
import ExamProfilePage from './ExamProfilePage';

afterEach(() => vi.unstubAllGlobals());

describe('JEE Main 2027 Session 1 requirement data', () => {
  it('carries exactly the researched draft values — bounds only from the printed ranges, no dimensions', () => {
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
    // Owner decision 2026-12-06 (Option B): size checks now enforce the
    // printed bulletin ranges as MACHINE checks, endpoints included, read
    // literally as kB. The bounds come only from the printed text — the
    // byte-definition question stays recorded as a caveat, not a bound.
    const expectedBounds = [
      { min: 10, max: 200 }, { min: 10, max: 100 }, { min: 50, max: 300 },
      { min: 50, max: 300 }, { min: 50, max: 300 }, { min: 50, max: 300 },
    ];
    uploads.forEach((rule, index) => {
      const size = rule.checks.find((check) => check.field === 'FILE_BYTES');
      expect(size?.kind).toBe('MACHINE');
      expect(size?.enforcement).toBe('MANDATORY');
      expect(size?.value).toEqual({
        unit: 'kB', min: expectedBounds[index].min, max: expectedBounds[index].max,
        minInclusive: true, maxInclusive: true,
      });
    });
    for (const rule of JEE_MAIN_PROFILE.rules) {
      // The research states no pixel dimensions for any JEE document.
      expect(rule.checks.some((check) => check.field === 'WIDTH_PX' || check.field === 'HEIGHT_PX')).toBe(false);
    }
    expect(JEE_MAIN_PROFILE.limitations.map((entry) => entry.issueKey)).toEqual(['jee-size-semantics']);
  });

  const photo = JEE_MAIN_PROFILE.rules.find((rule) => rule.documentKey === 'photo')!;

  async function photoReadiness(length: number) {
    vi.stubGlobal('createImageBitmap', async () => ({ width: 100, height: 200, close() {} }));
    const bytes = new Uint8Array(length);
    bytes.set([255, 216, 255, 224]);
    const file = new File([bytes], 'photo.jpg', { type: 'image/jpeg' });
    const validation = await validateDocument(photo, file);
    const readiness = evaluateChecklist([photo], {}, { photo: file }, { photo: validation },
      { [confirmationKey('photo', 'document-review')]: true });
    return { file, validation, readiness };
  }

  it('marks an in-range photo ready and builds the ZIP (Option B)', async () => {
    const { validation, readiness } = await photoReadiness(150_000);
    expect(validation.integrity).toBe('PASS');
    expect(validation.checks.format).toBe('PASS');
    expect(validation.checks.size).toBe('PASS');
    expect(readiness.ready).toBe(true);
    expect(readiness.eligibleFiles).toHaveLength(1);
    await expect(buildReadyZip(readiness)).resolves.toBeInstanceOf(Blob);
    expect(sizeBoundaryWarning(photo, 150_000)).toBeNull();
  });

  it('passes a photo in the lower ambiguity band with a boundary warning', async () => {
    const { validation, readiness } = await photoReadiness(10_100);
    expect(validation.checks.size).toBe('PASS');
    expect(readiness.ready).toBe(true);
    const warning = sizeBoundaryWarning(photo, 10_100);
    expect(warning).toContain('1,024');
    expect(warning).toContain('below the minimum');
  });

  it('passes a photo just above the lower band with no warning', async () => {
    const { validation } = await photoReadiness(10_500);
    expect(validation.checks.size).toBe('PASS');
    expect(sizeBoundaryWarning(photo, 10_500)).toBeNull();
  });

  it('fails a photo in the upper ambiguity band with a boundary warning', async () => {
    const { validation, readiness } = await photoReadiness(203_000);
    expect(validation.checks.size).toBe('NEEDS_CHANGES');
    expect(readiness.ready).toBe(false);
    const warning = sizeBoundaryWarning(photo, 203_000);
    expect(warning).toContain('above the printed');
    expect(warning).toContain('cannot promise the portal would accept');
  });

  it('fails a photo well above the printed range with no warning', async () => {
    const { validation, readiness } = await photoReadiness(250_000);
    expect(validation.checks.size).toBe('NEEDS_CHANGES');
    expect(readiness.rows[0].status).toBe('NEEDS_CHANGES');
    expect(readiness.ready).toBe(false);
    expect(sizeBoundaryWarning(photo, 250_000)).toBeNull();
  });
});

describe('profile registry', () => {
  it('registers JEE Main first in the requirement profile registry', () => {
    expect(EXAM_PROFILE_ENTRIES[0].slug).toBe('jee-main');
    expect(profileEntryForSlug('jee-main')?.profile).toBe(JEE_MAIN_PROFILE);
    expect(profileEntryForSlug('neet-ug')).toBeUndefined();
  });
});

describe('JEE Main combined page (requirements + preparation, one page)', () => {
  // The applicant route /exams/jee-main renders ExamProfilePage with the
  // registry's jee-main entry (App.tsx generates the route from the same
  // entry). These tests render exactly that component with exactly that
  // entry — the former JeeMainRequirements wrapper was removed in Phase 2
  // (D4) so coverage cannot drift from the served page.
  const jeeEntry = profileEntryForSlug('jee-main')!;
  const html = renderToStaticMarkup(
    <StaticRouter location="/exams/jee-main"><ExamProfilePage entry={jeeEntry} /></StaticRouter>,
  );

  it('shows requirements in the preparation cards without a duplicate list', () => {
    const prepareAt = html.indexOf('Prepare these documents');
    expect(prepareAt).toBeGreaterThan(-1);
    expect(html).not.toContain('Files to upload with your application');
    expect(html).toContain('Official source');
    // No intermediate step: nothing on the page navigates to a separate
    // requirements or prepare page, and the old handoff card is gone.
    expect(html).not.toContain('href="/exams/jee-main/prepare"');
    expect(html).not.toContain('href="/exams/jee-main/requirements"');
    expect(html).not.toContain('Ready to prepare your files?');
  });

  it('shows the exact published requirements with sources and the byte-definition caveat', () => {
    expect(html).toContain('10–200 KB');
    expect(html).toContain('10–100 KB');
    expect(html).toContain('50–300 KB');
    expect(html).toContain('JPG/JPEG');
    expect(html).toContain('NTA JEE Main 2027 Information Bulletin');
    expect(html).not.toContain('NTA does not say whether 1 kB means 1,000 or 1,024 bytes.'); // owner: removed from page 2026-12-12
    expect(html).toContain('Capture your live photograph on the NTA portal');
  });

  it('renders one prepare card per document, pre-set tool links, and a Download button waiting for a first file', () => {
    for (const rule of JEE_MAIN_PROFILE.rules) expect(html).toContain(rule.label);
    expect(html).toContain('/tools/photo?preset=jee-main-2027-session-1&amp;minKb=10&amp;maxKb=200');
    expect(html).toContain('/tools/signature?preset=jee-main-2027-session-1&amp;minKb=10&amp;maxKb=100');
    // Nothing is ready yet: the button keeps its plain label, is disabled,
    // and says what to do (partial-download wording, owner 2026-12-08).
    expect(html).toContain('Download ready documents');
    expect(html).toContain('disabled=""');
    expect(html).not.toContain('Download All is not available for JEE Main yet');
    expect(html).toContain('Add a document above to download.');
    expect(html).not.toContain('Download All unlocks when every required document above is Ready');
    expect(html).toContain('Does your NTA application require a disability certificate or UDID card?');
  });

  it('offers Save Draft in the download bar, at the right', () => {
    expect(html).toContain('Save Draft');
    expect(html).not.toContain('Drafts stay in this browser, on this device only.');
  });

  it('opens with one plain line and a live progress summary, nothing else above Prepare', () => {
    expect(html).toContain('Prepare your JEE Main documents');
    expect(html).toContain('0 of 8 checklist items ready');
    expect(html).toContain('role="progressbar"');
    const progressAt = html.indexOf('checklist items ready');
    expect(progressAt).toBeGreaterThan(-1);
    expect(progressAt).toBeLessThan(html.indexOf('Prepare these documents'));
    // The old three-paragraph honesty card at the top is gone; the honesty
    // lines now sit in the footer, one short line each.
    expect(html).not.toContain('Your files stay in this tab — nothing is uploaded.</p></div>');
    expect(html.indexOf('We reviewed these requirements using')).toBeGreaterThan(html.indexOf('Download ready documents'));
  });

  it('shows the requirements without repeating titles or size prompts', () => {
    expect(html).toContain('Class 10 or equivalent certificate OR marksheet');
    expect(html).toContain('Choose one legible PDF.');
    expect(html).toContain('certificate or marksheet');
    expect(html).not.toContain('Resize your photo here to');
    expect(html).not.toContain('I confirm: Confirm');
    expect(html).not.toContain('Size limits filled in.');
    expect(html).not.toContain('Opens in a new tab.');
  });

  it('shows the recorded session, historical review and limits of the review', () => {
    expect(html).toContain('JEE Main 2027 · Session 1');
    expect(html).toContain('10 December 2026');
    expect(html).toContain('Later amendments are unverified');
    expect(html).toContain('233,768-byte photo');
    expect(html).toContain('193,210 bytes');
  });

  it('keeps cards scannable: one spec line, details collapsed, portal steps as one-liners', () => {
    // One spec line per card/row, in the printed wording.
    expect(html).toContain('JPG/JPEG · 10–200 KB');
    expect(html).toContain('JPG/JPEG · 10–100 KB');
    // Secondary detail (instructions, sources, check rows) is collapsed.
    expect(html).toContain('<details');
    expect(html).toContain('>Details</summary>');
    // Short tool buttons, no helper prose next to them.
    expect(html).toContain('Open Photo Resizer');
    expect(html).not.toContain('Make this document — open');
    // Portal steps are grouped as one line each, and appear only once:
    // the old duplicated portal cards under the requirements list are gone.
    expect(html).toContain('On the official portal');
    expect(html).not.toContain('Steps you complete on the');
    expect(html.split('Capture your live photograph on the NTA portal').length - 1).toBe(1);
    // Sources remain available in each card's collapsed details.
    expect(html).toContain('Official source');
    expect(html).not.toContain('Files to upload with your application');
  });
});
