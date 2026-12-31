// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryDraftStore } from '../drafts/drafts';
import { profileEntryForSlug } from '../modelB/profiles';
import ExamProfilePage from '../pages/ExamProfilePage';
import Home from '../pages/Home';
import { FollowJee, JeePanel, MyExams, stage } from './FollowJee';

const key = 'examdocs.follow.jee-main.2027.session-1';
let host: HTMLDivElement;
let root: Root;
const render = (node: ReactNode) => act(() => root.render(<MemoryRouter>{node}</MemoryRouter>));
const click = (selector: string) => act(() => host.querySelector<HTMLElement>(selector)!.click());
const panel = () => host.querySelector<HTMLElement>('#my-exams');

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-31T09:00:00+05:30'));
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  vi.useRealTimers();
});

describe('Follow JEE Main', () => {
  it('keeps the homepage unchanged until followed and stores only one flag across remounts', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    render(<Home />);
    expect(panel()).toBeNull();
    render(<FollowJee />);
    expect(host.textContent).toContain('No alerts');
    click('button');
    expect(Object.entries(localStorage)).toEqual([[key, '1']]);
    render(<Home />);
    expect(panel()?.textContent).toContain('JEE Main 2027 · Session 1');
    expect(panel()?.querySelector('time')?.dateTime).toBe('2026-12-31');
    expect(panel()?.textContent).toContain('City slip released 30 Dec 2026');
    expect(panel()?.textContent).toContain('not your admit card');
    expect(panel()?.textContent).not.toMatch(/Session 2|registrations? open|admit cards? released|countdown/i);
    expect(host.querySelectorAll('section[aria-labelledby="home-tools"] a.card')).toHaveLength(6);
    expect(panel()?.querySelector('a[href="https://jeemain.nta.nic.in/"]')).toBeTruthy();
    const sources = [...panel()!.querySelectorAll<HTMLAnchorElement>('a[href$=".pdf"]')];
    expect(sources.map(a => a.href.split('_').pop())).toEqual([
      '20261224183448.pdf', '20261230203620.pdf', '20261231162503.pdf', '20261231171806.pdf',
      '20261127124848.pdf', '20261222164757.pdf', '20261224183448.pdf',
    ]);
    expect(sources.find(a => a.href.endsWith('20261222164757.pdf'))?.textContent).toContain('eligible Hatti');
    expect(sources.every(a => a.rel.includes('noreferrer'))).toBe(true);
    render(<FollowJee />);
    expect(host.querySelector('button')?.textContent).toBe('Unfollow');
    click('button');
    render(<MyExams />);
    expect(panel()).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('round-trips from the actual JEE checklist with its ordinary controls intact', async () => {
    const entry = profileEntryForSlug('jee-main')!;
    await act(async () => {
      root.render(<MemoryRouter initialEntries={['/exams/jee-main']}><Routes>
        <Route path="/exams/jee-main" element={<ExamProfilePage entry={entry} store={createMemoryDraftStore()} />} />
        <Route path="/" element={<Home />} />
      </Routes></MemoryRouter>);
    });
    const picker = host.querySelector('#exam-file-photo');
    expect(picker).toBeTruthy();
    click('button[aria-describedby="follow-help"]');
    expect(host.querySelector('#exam-file-photo')).toBe(picker);
    expect(host.textContent).toContain('Save Draft');
    click('a[href="/#my-exams"]');
    expect(panel()?.tabIndex).toBe(-1);
    await act(async () => { host.querySelector<HTMLAnchorElement>('#my-exams a[href="/exams/jee-main"]')!.click(); });
    expect(host.textContent).toContain('Unfollow');
    expect(host.querySelector('#exam-file-photo')).toBeTruthy();
  });

  it('never offers this bookmark for a different exam', async () => {
    await act(async () => {
      root.render(<MemoryRouter><ExamProfilePage entry={profileEntryForSlug('ssc-cgl')!} store={createMemoryDraftStore()} /></MemoryRouter>);
    });
    expect(host.textContent).not.toContain('Follow exam');
  });

  it('limits the action to prior own-scribe opt-ins and distinguishes the schedule from an assignment', () => {
    render(<JeePanel review={stage} />);
    const text = panel()!.textContent!;
    expect(text).toContain('PwD/PwBD candidates only');
    expect(text).toContain('chose your own scribe at registration and opted to give details at city intimation');
    expect(text).toContain('31 Dec 2026 to 4 Jan 2027, 11:50 PM IST');
    expect(text).toContain('No general registration or correction');
    expect(panel()!.querySelector('a[href$="20261231162503.pdf"]')?.closest('details')).toBeNull();
    const schedule = panel()!.querySelector('a[href$="20261231171806.pdf"]')!.closest('details')!;
    expect(schedule.textContent).toContain('Check NTA for your assigned date and shift');
    expect(schedule.textContent).toContain('20–24 Jan, both shifts. On 28 Jan, first shift only');
    expect(schedule.textContent).toContain('Paper 2A or 2B · 28 Jan, second shift');
    expect(schedule.textContent).toContain('Both papers together end at 6:30 PM');
    expect(schedule.textContent).toContain('First shift 9 AM–noon. Second shift 3–6 PM');
  });

  it('ends the scribe action automatically even if a future review covers the full window', () => {
    vi.setSystemTime(new Date('2027-01-04T18:19:59.999Z'));
    render(<JeePanel review={{ ...stage, checked: '2027-01-04', reviewBy: '2027-01-06' }} />);
    expect(panel()?.textContent).toContain('Register Scribe Details');
    act(() => { vi.advanceTimersByTime(1); });
    expect(panel()?.textContent).not.toContain('Register Scribe Details');
    expect(panel()?.textContent).toContain('Own-scribe window ended');
    expect(panel()?.textContent).toContain('City slip released');
    expect(panel()?.querySelector('a[href$="20261231162503.pdf"]')?.closest('details')).toBeTruthy();
  });

  it('drops time-sensitive claims on focus after suspension or missing source evidence', () => {
    render(<JeePanel review={stage} />);
    vi.setSystemTime(new Date('2027-01-03T09:00:00+05:30'));
    act(() => { window.dispatchEvent(new Event('focus')); });
    expect(panel()?.textContent).toContain('out of date');
    expect(panel()?.textContent).not.toMatch(/scribe|exam schedule/i);
    render(<JeePanel review={{ ...stage, scribe: { ...stage.scribe, url: '' } }} />);
    expect(panel()?.textContent).toContain('Status unavailable');
  });

  it('expires in a tab left open at midnight India time and keeps both destinations', () => {
    vi.setSystemTime(new Date('2027-01-01T23:59:59+05:30'));
    localStorage.setItem(key, '1');
    render(<MyExams />);
    expect(panel()?.textContent).toContain('city slip');
    act(() => { vi.advanceTimersByTime(1000); });
    expect(panel()?.textContent).toContain('out of date');
    expect(panel()?.textContent).not.toMatch(/city slip|Applications closed|scribe|exam schedule/i);
    expect(panel()?.querySelectorAll('a')).toHaveLength(2);
  });

  it('falls back to official and checklist links if notices are unavailable or the clock predates review', () => {
    render(<JeePanel review={null} />);
    expect(panel()?.textContent).toContain('Status unavailable');
    expect(panel()?.querySelectorAll('a')).toHaveLength(2);
    vi.setSystemTime(new Date('2026-12-29T23:59:59+05:30'));
    localStorage.setItem(key, '1');
    render(<MyExams />);
    expect(panel()?.textContent).toContain('Status unavailable');
    expect(panel()?.querySelector('time')).toBeNull();
  });

  it('handles denied storage without breaking search or the checklist', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('denied'); });
    render(<FollowJee />);
    expect(host.textContent).toContain('still use the checklist');
    render(<Home />);
    expect(panel()).toBeNull();
    expect(host.querySelector('input[type=search]')).toBeTruthy();
  });

  it('reports failed saves and removals without inventing a successful change', () => {
    render(<FollowJee />);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new DOMException('quota'); });
    click('button');
    expect(host.textContent).toContain('Could not save');
    expect(host.querySelector('button')?.textContent).toBe('Follow exam');
    click('button');
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => { throw new DOMException('denied'); });
    click('button');
    expect(host.textContent).toContain('Could not remove');
    expect(localStorage.getItem(key)).toBe('1');
    expect(host.querySelector('button')?.textContent).toBe('Unfollow');
  });

  it('ignores unknown values and picks up another tab’s follow or clear', () => {
    localStorage.setItem(key, 'garbage');
    render(<MyExams />);
    expect(panel()).toBeNull();
    localStorage.setItem(key, '1');
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key })); });
    expect(panel()).toBeTruthy();
    localStorage.clear();
    act(() => { window.dispatchEvent(new StorageEvent('storage', { key: null })); });
    expect(panel()).toBeNull();
  });
});
