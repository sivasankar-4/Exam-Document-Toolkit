// @vitest-environment jsdom
/**
 * Upload and technical-validation regression tests (Phase 2 Prompt 4).
 * Deterministic jsdom tests: image decoding is stubbed, so these verify
 * workflow, mapping, state and policy behaviour — not real browser
 * decoding or pixel handling.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXAM_PROFILE_ENTRIES, profileEntryForSlug, type ExamProfileEntry } from '../modelB/profiles';
import { evaluateChecklist, validateDocument } from '../modelB/policy';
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
function cards(): HTMLElement[] {
  return [...container.querySelectorAll('article')] as HTMLElement[];
}
function cardFor(label: string): HTMLElement {
  const card = cards().find((c) => c.textContent?.includes(label));
  if (!card) throw new Error(`card not found: ${label}`);
  return card;
}
async function chooseFile(input: HTMLInputElement, file: File, waitMs = 60) {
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
function jpegFile(name = 'photo.jpg', bytes = 30_000): File {
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, 0xff, 0xe0]);
  return new File([data], name, { type: 'image/jpeg' });
}
function zipButton(): HTMLButtonElement {
  return [...container.querySelectorAll('button')]
    .find((b) => b.textContent?.includes('Download') && (b.textContent?.includes('document') || b.textContent?.includes('ZIP'))) as HTMLButtonElement;
}

describe('upload mapping, replacement and removal', () => {
  it('files map to their own requirement cards; selected name is shown', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    const signature = cardFor('Scanned signature');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('my-photo.jpg', 50_000));
    expect(photo.textContent).toContain('Selected: my-photo.jpg');
    expect(signature.textContent).not.toContain('Selected:');
    await chooseFile(signature.querySelector('input[type="file"]')!, jpegFile('my-sign.jpg', 15_000));
    expect(signature.textContent).toContain('Selected: my-sign.jpg');
    expect(photo.textContent).toContain('Selected: my-photo.jpg');
  });

  it('remove clears file, status and download; readiness drops', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('p.jpg', 50_000));
    expect(photo.textContent).toContain('Remove file');
    const remove = [...photo.querySelectorAll('button')].find((b) => b.textContent === 'Remove file')!;
    await act(async () => { remove.click(); });
    expect(photo.textContent).not.toContain('Selected:');
    expect(photo.textContent).not.toContain('Remove file');
    expect(container.textContent).toContain('0 of');
  });

  it('replacing a file clears its confirmation checkbox', async () => {
    await renderEntry(profileEntryForSlug('upsc-cds')!);
    const photo = cardFor('Photograph');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('a.jpg', 50_000));
    const box = photo.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    expect(box.checked).toBe(true);
    expect(photo.textContent).toContain('Ready — technical compliance not verified');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('b.jpg', 50_000));
    const boxAfter = photo.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(boxAfter.checked).toBe(false);
    expect(photo.textContent).not.toContain('Ready — technical compliance not verified');
  });

  it('file picker accept filter comes from the verified format check', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const input = cardFor('passport-size photograph').querySelector('input[type="file"]') as HTMLInputElement;
    expect(input.accept).toContain('image/jpeg');
  });
});

describe('validation states and boundaries', () => {
  it('empty, corrupt and wrong-format files fail without crashing', async () => {
    const entry = profileEntryForSlug('jee-main')!;
    const photoRule = entry.profile.rules.find((r) => r.documentKey === 'photo')!;
    const empty = await validateDocument(photoRule, new File([], 'e.jpg', { type: 'image/jpeg' }));
    expect(empty.integrity).toBe('NEEDS_CHANGES');
    const corrupt = await validateDocument(photoRule, new File(['not an image at all'], 'c.jpg', { type: 'image/jpeg' }));
    expect(corrupt.integrity).toBe('NEEDS_CHANGES');
    const pdf = new Uint8Array(30_000);
    pdf.set([0x25, 0x50, 0x44, 0x46, 0x2d]);
    const wrongFormat = await validateDocument(photoRule, new File([pdf], 'x.pdf', { type: 'application/pdf' }));
    expect(wrongFormat.integrity).toBe('NEEDS_CHANGES');
  });

  it('size boundaries are exact at the printed limits (1 kB = 1,000 bytes)', async () => {
    const entry = profileEntryForSlug('jee-main')!;
    const photoRule = entry.profile.rules.find((r) => r.documentKey === 'photo')!;
    const sizeOutcome = async (bytes: number) => {
      const result = await validateDocument(photoRule, jpegFile('p.jpg', bytes));
      const check = photoRule.checks.find((c) => c.field === 'FILE_BYTES' && c.kind === 'MACHINE')!;
      return result.checks[check.checkKey];
    };
    expect(await sizeOutcome(9_999)).toBe('NEEDS_CHANGES');
    expect(await sizeOutcome(10_000)).toBe('PASS');
    expect(await sizeOutcome(200_000)).toBe('PASS');
    expect(await sizeOutcome(200_001)).toBe('NEEDS_CHANGES');
  });

  it('oversized file beyond the browser inspection limit is not called an official failure', async () => {
    const entry = profileEntryForSlug('jee-main')!;
    const photoRule = entry.profile.rules.find((r) => r.documentKey === 'photo')!;
    const huge = jpegFile('huge.jpg', 21 * 1024 * 1024);
    const result = await validateDocument(photoRule, huge);
    expect(result.integrity).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
  });

  it('validating state shows while checks run, then resolves', async () => {
    let release: (() => void) | undefined;
    vi.stubGlobal('createImageBitmap', () => new Promise((resolve) => {
      release = () => resolve({ width: 413, height: 531, close() {} });
    }));
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    const input = photo.querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [jpegFile('p.jpg', 50_000)], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(photo.textContent).toContain('Checking your file…');
    await act(async () => {
      release!();
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(photo.textContent).not.toContain('Checking your file…');
  });

  it('rapid replacement: older validation cannot overwrite the newer file', async () => {
    // Both files pass the 10-200 kB size check and reach decoding. The
    // older file's decoder is held unresolved; the newer file validates
    // first; then the older decoder resolves with failing dimensions.
    let resolveOlder: ((bitmap: unknown) => void) | undefined;
    let call = 0;
    vi.stubGlobal('createImageBitmap', () => {
      call += 1;
      if (call === 1) {
        return new Promise((resolve) => { resolveOlder = resolve; });
      }
      return Promise.resolve({ width: 413, height: 531, close() {} });
    });
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    const input = photo.querySelector('input[type="file"]') as HTMLInputElement;
    await chooseFile(input, jpegFile('old.jpg', 50_000), 20);
    expect(photo.textContent).toContain('Checking your file…');
    await chooseFile(input, jpegFile('new.jpg', 50_000), 60);
    expect(photo.textContent).toContain('Selected: new.jpg');
    expect(photo.textContent).not.toContain('Checking your file…');
    expect(photo.textContent).not.toContain('Needs changes');
    const statusBefore = photo.querySelector('[role="status"]')?.textContent;
    // Older validation now finishes with dimensions that would fail.
    await act(async () => {
      resolveOlder!({ width: 10, height: 10, close() {} });
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(photo.textContent).toContain('Selected: new.jpg');
    expect(photo.textContent).not.toContain('Needs changes');
    expect(photo.querySelector('[role="status"]')?.textContent).toBe(statusBefore);
    expect(photo.textContent).not.toContain('Checking your file…');
  });

  it('removal during validation: pending result does not reappear', async () => {
    let resolveDecode: ((bitmap: unknown) => void) | undefined;
    vi.stubGlobal('createImageBitmap', () => new Promise((resolve) => { resolveDecode = resolve; }));
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    const input = photo.querySelector('input[type="file"]') as HTMLInputElement;
    await chooseFile(input, jpegFile('pending.jpg', 50_000), 20);
    expect(photo.textContent).toContain('Checking your file…');
    const remove = [...photo.querySelectorAll('button')].find((b) => b.textContent === 'Remove file')!;
    await act(async () => { remove.click(); });
    expect(photo.textContent).not.toContain('Selected:');
    await act(async () => {
      resolveDecode!({ width: 413, height: 531, close() {} });
      await new Promise((r) => setTimeout(r, 60));
    });
    expect(photo.textContent).not.toContain('Selected:');
    expect(photo.textContent).not.toContain('Remove file');
    expect(photo.textContent).not.toContain('Checking your file…');
    expect(container.textContent).toContain('0 of');
    expect(zipButton().disabled).toBe(true);
  });
});

describe('readiness, ZIP gating and conditional changes', () => {
  it('ZIP stays disabled until a file is ready, then enables for ready files', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    expect(zipButton().disabled).toBe(true);
    const photo = cardFor('passport-size photograph');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('p.jpg', 50_000));
    // Checks pass but confirmation is outstanding: no individual Download
    // yet, ZIP still disabled, and the helper says what to do next.
    expect([...photo.querySelectorAll('button')].some((b) => b.textContent?.startsWith('Download'))).toBe(false);
    expect(zipButton().disabled).toBe(true);
    expect(container.textContent).toContain('Tick the confirmation above to download.');
    // JEE photo also needs its applicant confirmation before it is ready.
    const box = photo.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
    if (box && !box.checked) await act(async () => { box.click(); });
    expect([...photo.querySelectorAll('button')].some((b) => b.textContent?.startsWith('Download'))).toBe(true);
    expect(zipButton().disabled).toBe(false);
    expect(zipButton().textContent).toContain('ready document');
  });

  it('failed file gets no individual download and does not enable ZIP', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('small.jpg', 5_000));
    expect(photo.textContent).toContain('Needs changes');
    expect([...photo.querySelectorAll('button')].some((b) => b.textContent?.startsWith('Download'))).toBe(false);
    expect(zipButton().disabled).toBe(true);
    expect(container.textContent).toContain('Finish the steps above to download.');
  });

  it('conditional answer change after upload removes and restores the requirement', async () => {
    await renderEntry(profileEntryForSlug('ssc-cgl')!);
    const thumb = cardFor('Thumb impression');
    const select = thumb.querySelector('select') as HTMLSelectElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
    const answer = async (value: string) => {
      await act(async () => {
        setter.call(select, value);
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };
    const progress = () => {
      const match = container.textContent?.match(/(\d+) of (\d+) checklist items ready/);
      return { ready: Number(match![1]), total: Number(match![2]) };
    };
    // Requirement applies: upload a readable file and confirm it.
    await answer('yes');
    const withThumb = progress();
    await chooseFile(thumb.querySelector('input[type="file"]')!, jpegFile('thumb.jpg', 30_000));
    const box = thumb.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    expect(thumb.textContent).toContain('Selected: thumb.jpg');
    expect(progress().ready).toBe(withThumb.ready + 1);
    expect(progress().total).toBe(withThumb.total);
    // No longer applies: removed from the denominator, not a blocker.
    await answer('no');
    expect(thumb.textContent).toContain('Doesn’t apply to you');
    expect(progress().total).toBe(withThumb.total - 1);
    expect(progress().ready).toBe(withThumb.ready);
    // Applies again: the file is preserved, but its confirmation was
    // cleared by the answer change, so it is not ready until re-ticked.
    // (Actual current behaviour, documented rather than assumed.)
    await answer('yes');
    expect(thumb.textContent).toContain('Selected: thumb.jpg');
    expect(progress().total).toBe(withThumb.total);
    expect(progress().ready).toBe(withThumb.ready);
    const boxAgain = thumb.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(boxAgain.checked).toBe(false);
    await act(async () => { boxAgain.click(); });
    expect(progress().ready).toBe(withThumb.ready + 1);
  });

  it('all 19 profiles evaluate without files and never report ready', () => {
    expect(EXAM_PROFILE_ENTRIES).toHaveLength(19);
    for (const entry of EXAM_PROFILE_ENTRIES) {
      const readiness = evaluateChecklist(entry.profile.rules, {}, {}, {}, {});
      expect(readiness.ready, entry.slug).toBe(false);
      expect(readiness.eligibleFiles, entry.slug).toHaveLength(0);
    }
  });
});
