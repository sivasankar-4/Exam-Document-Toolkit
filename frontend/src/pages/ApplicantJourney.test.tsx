import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { ActiveProfile } from '../modelB/api';
import { adoptChecklist, newApplicantSession } from './ApplicantSession';
import { ApplicantCategories, CategoryChoices, ExamChoices, sameScope } from './ApplicantJourney';

const pin: ActiveProfile = {
  profileId: '9007199254740992', versionId: '9007199254740993',
  scope: { examSlug: 'synthetic-exam', cycleKey: '2027', sessionKey: 'session-1', stageKey: 'application' },
  rules: [{
    documentKey: 'photo', label: 'Photo', requiredness: 'CONDITIONAL', fulfillment: 'TOOLKIT',
    preparationMethod: 'PHOTO', condition: { questionKey: 'mode', operator: 'EQ', value: 'in-person' }, instructions: '', checks: [],
  }],
  sources: [], limitations: [],
};

describe('Model B applicant routes and session', () => {
  it('links an API-returned category directly to its exam list and exams directly to documents', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams"><CategoryChoices categories={[{slug: 'jee', label:'JEE'}]} />
      <ExamChoices exams={[{slug:'synthetic-exam',displayName:'Synthetic Exam',availability:'VERIFIED_SUPPORTED'}]} /></StaticRouter>);
    expect(html).toContain('href="/exams/category/jee"');
    expect(html).toContain('href="/exams/synthetic-exam/requirements"');
    expect(html).not.toContain('/recruitments');
    expect(html).toContain('Requirements verified and supported');
  });

  it('keeps explicit not-yet-verified and unsupported messages distinct', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams/category/jee"><ExamChoices exams={[
      {slug:'preview',displayName:'Preview',availability:'NOT_YET_VERIFIED'},
      {slug:'unsupported',displayName:'Unsupported',availability:'NOT_SUPPORTED'},
    ]} /></StaticRouter>);
    expect(html).toContain('Requirements not yet verified');
    expect(html).toContain('Exam not yet supported');
    expect(html).not.toContain('Requirements verified and supported');
  });

  it('does not present an empty list as a complete checklist and keeps independent navigation without a legacy notification link', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams"><ExamChoices exams={[]} />
      <ApplicantCategories /></StaticRouter>);
    expect(html).toContain('Choose a category to see which exam checklists are available.');
    expect(html).toContain('Not every exam is supported.');
    expect(html).not.toContain('Choose an exam to find its exact document checklist.');
    expect(html).toContain('This does not mean no documents are required');
    expect(html).not.toContain('href="/exams/legacy"');
    expect(html).toContain('href="/tools"');
  });

  it('preserves local files by reference and clears validation and confirmations on adoption', () => {
    const previous = newApplicantSession(pin);
    const file = new Blob([new Uint8Array([1, 4, 8])]) as File;
    previous.files.photo = file;
    previous.answers.mode = 'in-person';
    previous.validations.photo = { file, rule: pin.rules[0], mime: 'image/png', integrity: 'PASS', checks: {} };
    previous.confirmations['photo:consent'] = true;
    const replacement = {...pin, versionId: '9007199254740994'};
    const adopted = adoptChecklist(previous, replacement);
    expect(adopted.profile.versionId).toBe('9007199254740994');
    expect(adopted.files.photo).toBe(file);
    expect(adopted.answers.mode).toBe('in-person');
    expect(adopted.validations).toEqual({});
    expect(adopted.confirmations).toEqual({});
    expect(previous.profile.versionId).toBe('9007199254740993');
    expect(previous.confirmations['photo:consent']).toBe(true);
  });

  it('invalidates changed condition answers and checks each exact scope axis', () => {
    const previous = newApplicantSession(pin);
    previous.answers.mode = 'in-person';
    const changed = { ...pin, rules: [{ ...pin.rules[0], condition: {questionKey:'mode',operator:'EQ' as const,value:'online'} }] };
    expect(adoptChecklist(previous, changed).answers).toEqual({});
    expect(sameScope(pin.scope, {...pin.scope, sessionKey: 'session-2'})).toBe(false);
    expect(sameScope(pin.scope, {...pin.scope, stageKey: 'interview'})).toBe(false);
    expect(sameScope(pin.scope, {...pin.scope, cycleKey: '2026'})).toBe(false);
    expect(sameScope(pin.scope, {...pin.scope, examSlug: 'other'})).toBe(false);
  });
});
