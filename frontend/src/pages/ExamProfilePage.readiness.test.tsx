// @vitest-environment jsdom
/**
 * Readiness calculation regression tests (Phase 2 Prompt 5).
 * Assertions are on displayed counts, card status text and ZIP button
 * state — the readiness the applicant actually sees. Image decoding is
 * stubbed; this does not verify real browser decoding.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXAM_PROFILE_ENTRIES, profileEntryForSlug, type ExamProfileEntry } from '../modelB/profiles';
import ExamProfilePage from './ExamProfilePage';

let container: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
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
  container = document.createElement('div');
  document.body.append(container);
});
afterEach(async () => {
  const current = root;
  root = undefined;
  if (current) await act(async () => current.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function renderEntry(entry: ExamProfileEntry) {
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => {
    pageRoot.render(
      <MemoryRouter>
        <ExamProfilePage entry={entry} />
      </MemoryRouter>,
    );
  });
  await act(async () => { await Promise.resolve(); });
}
async function unmount() {
  const current = root;
  root = undefined;
  if (current) await act(async () => current.unmount());
  container.innerHTML = '';
}
function progress(): { ready: number; total: number } {
  const match = container.textContent?.match(/(\d+) of (\d+) checklist items ready/);
  if (!match) throw new Error('progress line not found');
  return { ready: Number(match[1]), total: Number(match[2]) };
}
function cardFor(label: string): HTMLElement {
  const card = [...container.querySelectorAll('article')]
    .find((c) => c.textContent?.includes(label)) as HTMLElement | undefined;
  if (!card) throw new Error(`card not found: ${label}`);
  return card;
}
async function chooseFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 60));
    for (let i = 0; i < 100 && container.textContent?.includes('Checking your file…'); i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}
function jpegFile(name: string, bytes: number): File {
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, 0xff, 0xe0]);
  return new File([data], name, { type: 'image/jpeg' });
}
function zipButton(): HTMLButtonElement {
  return [...container.querySelectorAll('button')]
    .find((b) => b.textContent?.includes('Download')
      && (b.textContent?.includes('document') || b.textContent?.includes('ZIP'))) as HTMLButtonElement;
}
async function tick(card: HTMLElement) {
  const box = card.querySelector('input[type="checkbox"]') as HTMLInputElement;
  if (box && !box.checked) await act(async () => { box.click(); });
}

describe('denominator across all 19 profiles', () => {
  it('initial displayed total equals the profile rule count, ready is zero, ZIP disabled', async () => {
    expect(EXAM_PROFILE_ENTRIES).toHaveLength(19);
    for (const entry of EXAM_PROFILE_ENTRIES) {
      await renderEntry(entry);
      // Unanswered conditional items stay in the denominator (transparent:
      // their cards say "Answer the question first"); nothing is
      // not-applicable until the applicant answers.
      expect(progress(), entry.slug).toEqual({ ready: 0, total: entry.profile.rules.length });
      expect(zipButton().disabled, entry.slug).toBe(true);
      const bar = zipButton().closest('.sticky')!;
      expect([...bar.querySelectorAll('button')].map(button => button.textContent), entry.slug)
        .toEqual(['Download ready documents', 'Save Draft']);
      expect(container.textContent).not.toContain('Check all files');
      expect(container.textContent).toContain('Files are checked automatically.');
      expect(container.textContent).toContain('two or more together as a ZIP');
      await unmount();
    }
  });

  it('profile with no conditional requirements counts every rule', async () => {
    const entry = profileEntryForSlug('sbi-po')!;
    expect(entry.profile.rules.some((r) => r.requiredness === 'CONDITIONAL')).toBe(false);
    await renderEntry(entry);
    expect(progress()).toEqual({ ready: 0, total: entry.profile.rules.length });
    expect(container.textContent).not.toContain('Answer the question first');
  });
});

describe('preferred failures never block readiness', () => {
  it('banking photo at non-preferred dimensions is Ready with a warning, counts, and enables ZIP', async () => {
    // Stub decoder reports 413x531; IBPS PO preferred photo is 200x230.
    await renderEntry(profileEntryForSlug('ibps-po')!);
    const photo = cardFor('Scanned photograph');
    const before = progress();
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('photo.jpg', 30_000));
    await tick(photo);
    expect(photo.textContent).toContain('Ready — a preferred size differs');
    expect(photo.textContent).not.toContain('Needs changes — open Details');
    expect(progress()).toEqual({ ready: before.ready + 1, total: before.total });
    expect(zipButton().disabled).toBe(false);
    expect(zipButton().textContent).toContain('1 ready document');
  });

  it('mandatory failure still blocks: card, count and ZIP agree', async () => {
    await renderEntry(profileEntryForSlug('ibps-po')!);
    const photo = cardFor('Scanned photograph');
    const before = progress();
    // 5 kB is below the mandatory 20-50 kB range.
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('small.jpg', 5_000));
    await tick(photo);
    expect(photo.textContent).toContain('Needs changes');
    expect(progress()).toEqual(before);
    expect(zipButton().disabled).toBe(true);
  });
});

describe('technically unverified but applicant-confirmed', () => {
  it('counts ready only after confirmation; clearing it immediately un-readies', async () => {
    await renderEntry(profileEntryForSlug('upsc-cds')!);
    const photo = cardFor('Photograph');
    const before = progress();
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('photo.jpg', 50_000));
    expect(photo.textContent).toContain('The toolkit cannot verify format or file size');
    expect(progress().ready).toBe(before.ready);
    expect(zipButton().disabled).toBe(true);
    await tick(photo);
    expect(photo.textContent).toContain('Ready — technical compliance not verified by this toolkit.');
    expect(progress().ready).toBe(before.ready + 1);
    expect(zipButton().disabled).toBe(false);
    const box = photo.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    expect(progress().ready).toBe(before.ready);
    expect(zipButton().disabled).toBe(true);
  });
});

describe('replacement and removal update readiness immediately', () => {
  it('replacing a ready file with a failing one drops the count and disables ZIP', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    const before = progress();
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('good.jpg', 50_000));
    await tick(photo);
    expect(progress().ready).toBe(before.ready + 1);
    expect(zipButton().disabled).toBe(false);
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('bad.jpg', 5_000));
    expect(photo.textContent).toContain('Needs changes');
    expect(progress().ready).toBe(before.ready);
    expect(zipButton().disabled).toBe(true);
  });

  it('removing a ready file drops the count; denominator unchanged', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    const before = progress();
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('good.jpg', 50_000));
    await tick(photo);
    expect(progress().ready).toBe(before.ready + 1);
    const remove = [...photo.querySelectorAll('button')].find((b) => b.textContent === 'Remove file')!;
    await act(async () => { remove.click(); });
    expect(progress()).toEqual(before);
    expect(zipButton().disabled).toBe(true);
  });
});

describe('readiness wording never implies official acceptance', () => {
  it('exam page does not carry the removed checks paragraph (owner 2026-12-12)', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    expect(container.textContent).not.toMatch(/does not guarantee/i);
    expect(container.textContent).not.toMatch(/official acceptance rule/i);
  });
});


describe('preferred AWAITING_CONFIRMATION (synthetic rule)', () => {
  it('card shows Ready with preferred guidance outstanding; count and ZIP agree', async () => {
    // No catalogue profile has a preferred confirmation check (all 48
    // preferred checks are banking width/height guidance), but the state
    // is reachable in the model, so it is covered with a synthetic rule.
    const base = profileEntryForSlug('jee-main')!;
    const synthetic = {
      ...base,
      profile: {
        ...base.profile,
        rules: [{
          documentKey: 'synthetic-photo',
          label: 'Synthetic photograph',
          instructions: 'Synthetic test document.',
          requiredness: 'REQUIRED' as const,
          fulfillment: 'TOOLKIT' as const,
          preparationMethod: 'PHOTO' as const,
          condition: null,
          checks: [
            { checkKey: 'format', field: 'FORMAT', kind: 'MACHINE' as const, enforcement: 'MANDATORY' as const,
              value: ['image/jpeg'], sourceValueText: 'JPEG', evidenceKeys: [] },
            { checkKey: 'size', field: 'FILE_BYTES', kind: 'MACHINE' as const, enforcement: 'MANDATORY' as const,
              value: { unit: 'kB', min: 10, minInclusive: true, max: 200, maxInclusive: true },
              sourceValueText: '10-200 kB', evidenceKeys: [] },
            { checkKey: 'preferred-review', field: 'TEXT', kind: 'APPLICANT_CONFIRMATION' as const,
              enforcement: 'PREFERRED' as const, value: 'Confirm the preferred guidance.',
              sourceValueText: 'Preferred guidance', evidenceKeys: [] },
          ],
        }],
      },
    };
    await renderEntry(synthetic as ExamProfileEntry);
    const card = cardFor('Synthetic photograph');
    await chooseFile(card.querySelector('input[type="file"]')!, jpegFile('photo.jpg', 50_000));
    // Mandatory checks pass; preferred confirmation outstanding.
    expect(card.textContent).toContain('Ready — preferred guidance needs confirmation. Open Details.');
    expect(card.textContent).not.toContain('Tick this box before downloading');
    expect(card.querySelector('.zip-attention')).toBeNull();
    expect(progress()).toEqual({ ready: 1, total: 1 });
    expect(zipButton().disabled).toBe(false);
  });
});
