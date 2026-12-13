// @vitest-environment jsdom
/**
 * Batch A3 regression tests: confirmation-checkbox gating (LIVE-003),
 * DSSSB duplicate spec line (LIVE-005), file-picker focus pairing
 * (A11Y-001), standalone-link tap targets (MOB-001) and the mobile
 * sticky action bar (MOB-005).
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { profileEntryForSlug, type ExamProfileEntry } from '../modelB/profiles';
import ExamProfilePage, { specLine } from './ExamProfilePage';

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

function jpegFile(name = 'photo.jpg', bytes = 50_000): File {
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, 0xff, 0xe0]);
  return new File([data], name, { type: 'image/jpeg' });
}

describe('batch A3 exam page fixes', () => {
  it('LIVE-003: confirmation box disabled before a file and for an invalid file, enabled once checks pass (JEE)', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    const box = () => photo.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(box().disabled).toBe(true); // no file yet

    // 5 kB is below the printed 10–200 kB mandatory range: needs changes.
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('small.jpg', 5_000));
    expect(photo.textContent).toContain('Needs changes');
    expect(box().disabled).toBe(true);

    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('photo.jpg', 50_000));
    expect(box().disabled).toBe(false);
  });

  it('LIVE-003: same gating on a technical-unverified exam (DSSSB photo)', async () => {
    await renderEntry(profileEntryForSlug('dsssb')!);
    const entry = profileEntryForSlug('dsssb')!;
    const photoRule = entry.profile.rules.find((r) => r.documentKey === 'photo')!;
    const card = cardFor(photoRule.label);
    const box = card.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(box.disabled).toBe(true);
    await chooseFile(card.querySelector('input[type="file"]')!, jpegFile());
    expect(box.disabled).toBe(false);
  });

  it('LIVE-005: spec line shows the fallback once when format and size are both unstated', () => {
    const entry = profileEntryForSlug('dsssb')!;
    const photoRule = entry.profile.rules.find((r) => r.documentKey === 'photo')!;
    const line = specLine(photoRule);
    expect(line).toBe('See the official exam instructions');
    expect(line.match(/See the official exam instructions/g)).toHaveLength(1);
  });

  it('A11Y-001: every exam file input is immediately followed by its focus-pairing label', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const inputs = [...container.querySelectorAll('input[type="file"]')];
    expect(inputs.length).toBeGreaterThan(0);
    for (const input of inputs) {
      expect(input.className).toContain('file-picker-input');
      const label = input.nextElementSibling;
      expect(label?.tagName).toBe('LABEL');
      expect(label?.className).toContain('file-picker-label');
      expect(label?.getAttribute('for')).toBe(input.id);
    }
  });

  it('MOB-001/MOB-005: standalone links carry 44px targets; action bar is sticky at all widths', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const categoryLink = [...container.querySelectorAll('a')]
      .find((a) => a.textContent === 'All examinations');
    expect(categoryLink?.className).toContain('min-h-[44px]');
    const save = [...container.querySelectorAll('button')]
      .find((b) => b.textContent === 'Save Draft')!;
    const bar = save.closest('div.sticky');
    expect(bar).toBeTruthy();
    expect(bar?.className).toContain('bottom-0');
    expect(bar?.className).not.toContain('lg:sticky');
  });
});
