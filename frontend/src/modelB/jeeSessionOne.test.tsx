import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import draft from '../../../docs/jee-main-2027-session-1.draft.json';
import { ApplicantSessionProvider, newApplicantSession } from '../pages/ApplicantSession';
import { PinnedChecklist } from '../pages/ApplicantJourney';
import { getActiveProfile, type ActiveProfile } from './api';
import { isJeeSessionOne, jeeFormatFeedback, jeePortalProgressKey, JEE_NOT_SURE } from './jeeSessionOne';
import { applicabilityFor, buildReadyZip, confirmationKey, evaluateChecklist, validateDocument } from './policy';

const fixture = {
  profileId: '31', versionId: '92', scope: draft.scope,
  rules: draft.rules.map(rule => ({...rule, preparationMethod: rule.documentKey === 'photo' ? 'PHOTO'
    : rule.documentKey === 'signature' ? 'SIGNATURE' : rule.fulfillment})),
  sources: draft.evidence, limitations: draft.issues,
} as unknown as ActiveProfile;

const render = (session = newApplicantSession(fixture)) => renderToStaticMarkup(
  <StaticRouter location="/exams/jee-main/requirements"><ApplicantSessionProvider>
    <PinnedChecklist session={session} />
  </ApplicantSessionProvider></StaticRouter>,
);

afterEach(() => vi.unstubAllGlobals());

describe('JEE Main 2027 Session 1 preparation only', () => {
  it('limits its UI guard to the exact scope on all four axes', () => {
    expect(isJeeSessionOne(fixture.scope)).toBe(true);
    for (const axis of ['examSlug', 'cycleKey', 'sessionKey', 'stageKey'] as const) {
      expect(isJeeSessionOne({...fixture.scope, [axis]: 'other'})).toBe(false);
    }
  });

  it('reads the drafted checklist through the existing API parser without inventing a machine bound', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify(fixture)));
    vi.stubGlobal('fetch', fetch);
    const profile = await getActiveProfile('31');
    expect(profile.scope).toEqual(draft.scope);
    const uploads = profile.rules.filter(r => r.fulfillment !== 'OFFICIAL_PORTAL');
    expect(uploads).toHaveLength(6);
    expect(profile.rules.filter(r => r.fulfillment === 'OFFICIAL_PORTAL')).toHaveLength(2);
    expect(uploads.map(r => r.checks.find(c => c.field === 'FILE_BYTES')!.sourceValueText))
      .toEqual(draft.rules.slice(0, 6).map(r => r.checks.find(c => c.field === 'FILE_BYTES')!.sourceValueText));
    expect(uploads.every(r => r.checks.some(c => c.field === 'FILE_BYTES' && c.kind === 'UNRESOLVED'
      && c.enforcement === 'MANDATORY' && c.value === null))).toBe(true);
    expect(fetch.mock.calls).toHaveLength(1);
  });

  it('renders separate PDF OR choice, three-way applicability, external steps and a blocked ZIP', () => {
    const initial = render();
    expect(initial).toContain('Class 10 or equivalent certificate OR marksheet');
    expect(initial.match(/type="file"/g)).toHaveLength(3);
    expect(initial).toContain('Not sure');
    expect(initial).toMatch(/Doesn(?:&#x27;|\u2019)t apply/);
    expect(initial).toContain('Ready ZIP unavailable');
    expect(initial).toContain('Choose a JPG/JPEG file.');
    expect(initial.match(/Mark done on the NTA portal/g)).toHaveLength(1);
    expect(initial).not.toMatch(/type="file"[^>]*multiple/);
    const session = newApplicantSession(fixture);
    session.answers['category-details-applies'] = true;
    session.answers['disability-or-udid-applies'] = true;
    session.answers['non-indian-passport-applies'] = false;
    session.answers['writing-limitation-applies'] = JEE_NOT_SURE;
    session.confirmations[jeePortalProgressKey('live-photo')] = true;
    const updated = render(session);
    expect(updated.match(/type="file"/g)).toHaveLength(4);
    expect(updated).toContain('value="not-sure" selected=""');
    expect(updated.match(/Mark done on the NTA portal/g)).toHaveLength(2);
    expect(updated).toContain('self-reported, not verified by the Toolkit');
    expect(updated).toMatch(/disabled="">Check status and download ZIP/);
  });

  it('never treats Not sure as Not applicable for any draft condition', () => {
    for (const rule of fixture.rules.filter(r => r.condition)) {
      const key = rule.condition!.questionKey;
      expect(applicabilityFor(rule, {})).toBe('UNANSWERED');
      expect(applicabilityFor(rule, {[key]: JEE_NOT_SURE})).toBe('UNANSWERED');
      expect(applicabilityFor(rule, {[key]: false})).toBe('NOT_APPLICABLE');
      expect(applicabilityFor(rule, {[key]: true})).toBe('REQUIRED');
    }
  });

  it('reports genuine JPEG format separately without testing guessed byte boundaries', async () => {
    vi.stubGlobal('createImageBitmap', async () => ({width: 100, height: 100, close() {}}));
    const photo = fixture.rules[0];
    for (const length of [9999, 10000, 10001, 10239, 10240, 10241, 199999, 200000, 200001, 204799, 204800, 204801]) {
      const bytes = new Uint8Array(length);
      bytes.set([255, 216, 255, 224]);
      const file = new Blob([bytes], {type:'image/jpeg'}) as File;
      const validation = await validateDocument(photo, file);
      const ready = evaluateChecklist([photo], {}, {photo:file}, {photo:validation}, {[confirmationKey('photo','document-review')]:true});
      expect(jeeFormatFeedback(photo, file, validation)).toMatch(/File type checked/);
      expect(ready.rows[0].checks).toContainEqual({checkKey:'size', outcome:'CHECK_OFFICIAL_INSTRUCTIONS'});
      // Owner policy 2026-12-10: an unspecified size no longer permanently
      // blocks a readable, explicitly confirmed file — but it is flagged
      // technically unverified, never described as validated.
      expect(ready.rows[0].technicalUnverified).toBe(true);
      expect(ready.ready).toBe(true);
    }
  });

  it('rejects a fake JPEG, distinguishes an unavailable decoder, and checks either one Class 10 PDF', async () => {
    const photo = fixture.rules[0];
    const fake = new Blob(['not a photo'], {type:'image/jpeg'}) as File;
    expect(jeeFormatFeedback(photo, fake, await validateDocument(photo, fake))).toMatch(/Needs changes/);
    vi.stubGlobal('createImageBitmap', undefined);
    const undecoded = new Blob([new Uint8Array([255,216,255,224])], {type:'image/jpeg'}) as File;
    expect(jeeFormatFeedback(photo, undecoded, await validateDocument(photo, undecoded))).toMatch(/could not check/);
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const bytes = new Uint8Array(await pdf.save());
    const class10 = fixture.rules[2];
    for (const name of ['certificate.pdf', 'marksheet.pdf']) {
      const file = Object.assign(new Blob([bytes], {type:'application/pdf'}), {name}) as File;
      const result = await validateDocument(class10, file);
      expect(jeeFormatFeedback(class10, file, result)).toMatch(/File type checked/);
      const another = new Blob([bytes], {type:'application/pdf'}) as File;
      expect(jeeFormatFeedback(class10, another, result)).toMatch(/file type has not been checked yet/);
    }
  });
});
