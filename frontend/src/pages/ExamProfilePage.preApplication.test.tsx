// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Scope } from '../modelB/api';
import { profileEntryForSlug } from '../modelB/profiles';
import JeeApplicationReadiness from '../components/JeeApplicationReadiness';
import ExamProfilePage from './ExamProfilePage';

const jeeScope: Scope = {
  examSlug: 'jee-main', cycleKey: '2027', sessionKey: 'session-1', stageKey: 'online-application',
};
const faq = 'https://cdnbbsr.s3waas.gov.in/s3f8e59f4b2fe7c5705bf878bbd494ccdf/uploads/2026/11/202611201718701424.pdf';
let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-30T04:00:00+05:30'));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function render(scope = jeeScope) {
  await act(async () => root.render(<JeeApplicationReadiness scope={scope} />));
}
function panel() {
  return container.querySelector<HTMLDetailsElement>('[data-testid="jee-pre-application"]')!;
}

describe('JEE 2027 pre-application review', () => {
  it('defaults collapsed and displays source-specific preparation without assuming registration is open', async () => {
    await render();
    expect(panel().open).toBe(false);
    expect(panel().querySelector('summary')?.textContent).toContain('Before applying: JEE Main 2027');
    expect(panel().textContent).toContain('Session 1 registration is closed');
    expect(panel().textContent).toContain('not a Session 2 registration announcement');
    expect(panel().textContent).toContain('No check guarantees eligibility or acceptance.');
    expect(panel().textContent).not.toContain('Update needed:');
    expect(panel().querySelector('a[href="https://jeemain.nta.nic.in/"]')).toBeTruthy();
  });

  it.each([
    { examSlug: 'ssc-cgl' }, { cycleKey: '2028' }, { sessionKey: 'session-2' }, { stageKey: 'counselling' },
  ])('does not reuse edition-specific tips for a different scope: %o', async (change) => {
    await render({ ...jeeScope, ...change });
    expect(panel()).toBeNull();
  });

  it('preserves the conditional category and identity exceptions and links exact source pages', async () => {
    await render();
    const content = panel().textContent!;
    expect(content).toContain('Category proof (only if applicable)');
    expect(content).toContain('if applied and pending');
    expect(content).toContain('not as a certificate upload');
    expect(content).toContain('actual certificate for admission verification');
    expect(content).toContain('NRIs without Aadhaar and foreign nationals, including OCI');
    expect(content).toContain('Aadhaar name mismatch alone');
    expect(content).toContain('APAAR is not mandatory');
    expect(content).toContain('Candidates sitting Class 12 in 2026-27');
    expect(content).toContain('scanned-photo resizer cannot replace');
    for (const page of [1, 2, 4, 6]) expect(panel().querySelector('a[href="' + faq + '#page=' + page + '"]')).toBeTruthy();
    expect(panel().querySelector('a[href*="202610281658843201.pdf"]')).toBeTruthy();
    expect(panel().querySelectorAll('input')).toHaveLength(5);
    expect([...panel().querySelectorAll('input')].every((input) => input.type === 'checkbox')).toBe(true);
    expect(panel().querySelector('form, select, textarea, input[type="file"]')).toBeNull();
  });

  it('marks stale source guidance at the editorial review boundary', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2027-01-02T00:00:00+05:30'));
    await render();
    expect(panel().textContent).toContain('Update needed: this guide may be outdated');
    expect(panel().querySelector('a[href="https://jeemain.nta.nic.in/"]')).toBeTruthy();
  });

  it('reviews tips without changing file readiness, downloads, or draft controls', async () => {
    await act(async () => root.render(
      <MemoryRouter><ExamProfilePage entry={profileEntryForSlug('jee-main')!} /></MemoryRouter>
    ));
    const progress = container.querySelector('[role="progressbar"]')!;
    const count = progress.getAttribute('aria-valuenow');
    const max = progress.getAttribute('aria-valuemax');
    const pickers = container.querySelectorAll('input[type="file"]').length;
    const actions = container.querySelector('.exam-actions')!;
    const download = actions.querySelector('button')!;
    const saveDraft = [...actions.querySelectorAll('button')].find((button) => button.textContent === 'Save Draft');
    expect(pickers).toBeGreaterThan(0);
    expect(count).toBe('0');
    expect(download.disabled).toBe(true);
    expect(saveDraft).toBeTruthy();
    expect(panel().compareDocumentPosition(container.querySelector('input[type="file"]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await act(async () => {
      panel().open = true;
      panel().querySelectorAll('input[type="checkbox"]').forEach((input) => (input as HTMLInputElement).click());
    });
    expect([...panel().querySelectorAll('input')].every((box) => box.checked)).toBe(true);
    expect(progress.getAttribute('aria-valuenow')).toBe(count);
    expect(progress.getAttribute('aria-valuemax')).toBe(max);
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(pickers);
    expect(download.disabled).toBe(true);
    expect(saveDraft?.disabled).toBe(false);

    await act(async () => root.render(<div />));
    await act(async () => root.render(<MemoryRouter><ExamProfilePage entry={profileEntryForSlug('jee-main')!} /></MemoryRouter>));
    expect([...panel().querySelectorAll('input')].every((box) => !box.checked)).toBe(true);
  });
});
