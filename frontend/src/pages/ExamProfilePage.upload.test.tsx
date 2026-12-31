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
import { createMemoryDraftStore, type DraftStore } from '../drafts/drafts';
import { EXAM_PROFILE_ENTRIES, profileEntryForSlug, type ExamProfileEntry } from '../modelB/profiles';
import { evaluateChecklist, validateDocument } from '../modelB/policy';
import { correctionPlan } from '../modelB/correction';
import { comparisonLimits } from '../components/Class10Comparison';
import * as image from '../processing/image';
import { PDFDocument } from 'pdf-lib';
import ExamProfilePage from './ExamProfilePage';
import { draftChecklistProgress } from './MyDrafts';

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

async function renderEntry(entry: ExamProfileEntry, store?: DraftStore) {
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => {
    pageRoot.render(
      <MemoryRouter>
        <ExamProfilePage entry={entry} store={store} />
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

describe('guided document correction', () => {
  const button = (name: string) => [...container.querySelectorAll('button')].find(b => b.textContent === name);
  const click = async (name: string) => {
    expect(button(name), name).toBeTruthy();
    await act(async () => { button(name)!.click(); });
  };
  async function waitForAction(name: string) {
    // A candidate is not usable until its local preview URL has been attached.
    await vi.waitFor(async () => {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 20)); });
      expect(button(name)?.disabled).toBe(false);
    }, { timeout: 5000 });
  }
  beforeEach(() => {
    vi.stubGlobal('URL', class extends URL {
      static createObjectURL = vi.fn(() => 'blob:preview');
      static revokeObjectURL = vi.fn();
    });
  });
  afterEach(() => { vi.restoreAllMocks(); });

  async function oversizedPhoto() {
    vi.spyOn(image, 'loadImage').mockResolvedValue({ naturalWidth: 413, naturalHeight: 531 } as HTMLImageElement);
    await renderEntry(profileEntryForSlug('ibps-po')!);
    const card = cards().find(c => c.querySelector('#exam-file-photo'))!;
    await chooseFile(card.querySelector('input[type=file]')!, jpegFile('original.jpg', 75_000));
    return card;
  }
  const encoded = (size: number) => ({
    blob: jpegFile('result.jpg', size), width: 413, height: 531, viaWorker: true,
    quality: 0.8, withinRange: true, note: '',
  });
  it('offers JPEG for a readable PNG mismatch, never for stale, corrupt or already valid files', async () => {
    const rule = profileEntryForSlug('ibps-po')!.profile.rules.find(r => r.documentKey === 'photo')!;
    const bytes = new Uint8Array(30_000);
    bytes.set([137, 80, 78, 71, 13, 10, 26, 10]);
    const png = new File([bytes], 'photo.png', { type: 'image/png' });
    const result = await validateDocument(rule, png);
    expect(correctionPlan(rule, png, result)?.format).toBe('JPEG');
    const valid = jpegFile();
    expect(correctionPlan(rule, valid, result)).toBeNull();
    expect(correctionPlan(rule, valid, await validateDocument(rule, valid))).toBeNull();
    const bad = new File(['broken'], 'photo.jpg', { type: 'image/jpeg' });
    expect(correctionPlan(rule, bad, await validateDocument(rule, bad))).toBeNull();
  });
  it('uses the published byte bounds, previews, discards and applies only with fresh confirmation', async () => {
    const process = vi.spyOn(image, 'processImage').mockResolvedValue(encoded(32_000));
    const card = await oversizedPhoto();
    await click('Fix image');
    await waitForAction('Use corrected copy');
    expect(process).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
      targetWidth: 413, targetHeight: 531,
    }), 'JPEG', 20_000, 50_000);
    expect(card.querySelector('img')?.src).toContain('blob:preview');
    expect(card.textContent).toContain('original.jpg');
    expect(zipButton().disabled).toBe(true);
    await click('Keep original');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
    expect(card.textContent).toContain('original.jpg');
    await click('Fix image');
    await waitForAction('Use corrected copy');
    await click('Use corrected copy');
    expect(card.textContent).toContain('photo-corrected.jpg');
    expect(card.textContent).not.toContain('original.jpg');
    const confirm = card.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    expect(confirm.checked).toBe(false);
    expect(zipButton().disabled).toBe(true);
    await act(async () => { confirm.click(); });
    expect(zipButton().disabled).toBe(false);
    expect(button('Fix image')).toBeUndefined();
  });
  it('rechecks the bytes even when the encoder reports success', async () => {
    vi.spyOn(image, 'processImage').mockResolvedValue(encoded(55_000));
    const card = await oversizedPhoto();
    await click('Fix image');
    await waitForAction('Fix image');
    expect(card.querySelector('[role=alert]')?.textContent).toContain('did not pass');
    expect(button('Use corrected copy')).toBeUndefined();
    expect(card.textContent).toContain('original.jpg');
    expect(zipButton().disabled).toBe(true);
  });
  it.each(['Cancel', 'Remove file'])('ignores a late image result after %s', async action => {
    let finish!: (result: ReturnType<typeof encoded>) => void;
    vi.spyOn(image, 'processImage').mockImplementation(() => new Promise(resolve => { finish = resolve; }));
    const card = await oversizedPhoto();
    await click('Fix image');
    await click(action);
    await act(async () => { finish(encoded(32_000)); });
    expect(button('Use corrected copy')).toBeUndefined();
    expect(card.textContent?.includes('original.jpg')).toBe(action === 'Cancel');
    expect(zipButton().disabled).toBe(true);
  });
  it('rechecks a real compressed PDF before replacing an oversized certificate', async () => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const bytes = await doc.save();
    const file = new File([new Uint8Array(bytes), ' '.repeat(510_000)], 'scan.pdf', { type: 'application/pdf' });
    await renderEntry(profileEntryForSlug('ibps-po')!);
    const card = cardFor('SSC/SSLC');
    await chooseFile(card.querySelector('input[type=file]')!, file);
    await click('Try compressing PDF');
    await waitForAction('Use corrected copy');
    expect(card.textContent).toContain('scan.pdf');
    expect(card.textContent).toContain('Review PDF');
    await click('Use corrected copy');
    expect(card.textContent).toContain('-corrected.pdf');
    expect(card.textContent).not.toContain('scan.pdf');
  });
});

describe('Class 10 PDF comparison', () => {
  const panel = () => [...container.querySelectorAll('details')].find(d =>
    d.querySelector('summary')?.textContent === 'Compare Class 10 PDF limits');
  async function pdf(bytes: number, name = 'local-only.pdf') {
    const doc = await PDFDocument.create();
    doc.addPage();
    const data = new Uint8Array(await doc.save());
    return new File([data, ' '.repeat(bytes - data.length)], name, { type: 'application/pdf' });
  }
  async function openPanel() {
    await vi.waitFor(async () => {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)); });
      expect(panel()).toBeDefined();
    });
    const details = panel()!;
    if (!details.open) await act(async () => { details.querySelector('summary')!.click(); });
    expect(details.open).toBe(true);
    return details;
  }
  it('compares one oversized JEE upload, leaves correction intact and never unlocks a failed file', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const row = cardFor('Class 10 or equivalent');
    const input = row.querySelector<HTMLInputElement>('input[type=file]')!;
    expect(panel()).toBeUndefined();
    await chooseFile(input, await pdf(350_000));
    const details = await openPanel();
    expect(details.textContent).toContain('JEE Main 2027 · Session 1 · 50–300 KB');
    expect(details.textContent).toContain('50,000 bytes over maximum');
    expect(details.textContent).toContain('4 IBPS exams (2026) · Up to 500 KB');
    expect(details.textContent).toContain('Within size limits here');
    expect(details.textContent).toContain('A marksheet alone is insufficient');
    expect(details.textContent).toContain('Type and size only.');
    expect(details.textContent).toContain('Check the document, page size and legibility yourself.');
    expect(details.querySelectorAll('a')).toHaveLength(5);
    for (const link of details.querySelectorAll('a')) {
      expect(link.href).toMatch(/^https:\/\/www\.(nta\.gov|ibps)\.in\/.+#page=\d+$/);
      expect(link.href).not.toContain('local-only.pdf');
    }
    expect(row.textContent).toContain('Try compressing PDF');
    expect(row.textContent).not.toContain('Download Class 10 file');
    expect(zipButton().disabled).toBe(true);
    await act(async () => { details.querySelector('summary')!.click(); });
    expect(details.open).toBe(false);
    expect(row.textContent).toContain('local-only.pdf');
  });
  it('uses exact bytes on replacement, preserves the confirmation gate and discards stale results', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const row = cardFor('Class 10 or equivalent');
    const input = row.querySelector<HTMLInputElement>('input[type=file]')!;
    const tick = row.querySelector<HTMLInputElement>('input[type=checkbox]')!;
    await chooseFile(input, await pdf(120_000));
    expect((await openPanel()).textContent?.match(/Within size limits here/g)).toHaveLength(2);
    expect(tick.checked).toBe(false);
    expect(row.textContent).not.toContain('Download Class 10 file');
    await act(async () => { tick.click(); });
    expect(row.textContent).toContain('Download Class 10 file');
    await chooseFile(input, await pdf(300_001));
    const next = await openPanel();
    expect(next.textContent).toContain('1 byte over maximum');
    expect(next.textContent).toContain('At 1,024 bytes per KB this would be within range');
    expect(next.textContent).not.toContain('120,000');
    expect(tick.checked).toBe(false);
    expect(row.textContent).not.toContain('Download Class 10 file');
    await chooseFile(input, new File(['invalid'], 'invalid.pdf', { type: 'application/pdf' }));
    expect(panel()).toBeUndefined();
    await chooseFile(input, jpegFile('misleading.pdf'));
    expect(panel()).toBeUndefined();
  });
  it.each(['ibps-po', 'ibps-clerk', 'ibps-rrb-po', 'ibps-rrb-clerk'])(
    'compares from %s without applying the JEE minimum to a certificate or other files', async slug => {
      await renderEntry(profileEntryForSlug(slug)!);
      const row = cards().find(c => c.querySelector('#exam-file-class10-certificate'))!;
      const input = row.querySelector<HTMLInputElement>('input[type=file]')!;
      await chooseFile(input, await pdf(40_000));
      const details = await openPanel();
      expect(details.textContent).toContain('10,000 bytes below minimum');
      expect(details.textContent).toContain('Within size limits here');
      expect(row.querySelector<HTMLInputElement>('input[type=checkbox]')?.disabled).toBe(false);
      await act(async () => { [...row.querySelectorAll('button')].find(b => b.textContent === 'Remove file')!.click(); });
      expect(panel()).toBeUndefined();
      await chooseFile(container.querySelector<HTMLInputElement>('#exam-file-photo')!, await pdf(40_000));
      expect(panel()).toBeUndefined();
    });
  it('warns about ambiguous units and respects inclusive maxima', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const input = container.querySelector<HTMLInputElement>('#exam-file-class10-evidence')!;
    for (const [size, matches, borderline] of [[50_000, 2, true], [300_000, 2, false],
      [500_000, 1, false], [500_001, 0, true], [785_845, 0, false]] as const) {
      await chooseFile(input, await pdf(size));
      const text = (await openPanel()).textContent!;
      expect(text.match(/Within size limits here/g) ?? []).toHaveLength(matches);
      expect(text.includes('Close to the limit.')).toBe(borderline);
    }
  });
  it('does not combine unsourced, conditional or diverging bank limits', () => {
    const entry = profileEntryForSlug('ibps-po')!;
    const entries = EXAM_PROFILE_ENTRIES.map(e => e === entry ? { ...e, profile: structuredClone(e.profile) } : e);
    const profile = entries.find(e => e.slug === 'ibps-po')!.profile;
    const rule = profile.rules.find(r => r.documentKey === 'class10-certificate')!;
    expect(comparisonLimits(entries)).toBeTruthy();
    rule.requiredness = 'CONDITIONAL';
    expect(comparisonLimits(entries)).toBeNull();
    rule.requiredness = 'REQUIRED';
    const check = rule.checks.find(c => c.field === 'FILE_BYTES')!;
    check.sourceValueText = 'up to 400 KB';
    expect(comparisonLimits(entries)).toBeNull();
    check.value = { unit: 'kB', max: 400, maxInclusive: true };
    expect(comparisonLimits(entries)).toBeNull();
    check.sourceValueText = 'up to 500 KB';
    check.value = { unit: 'kB', max: 500, maxInclusive: true };
    profile.sources = [];
    expect(comparisonLimits(entries)).toBeNull();
  });
});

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
    expect(boxAfter.classList.contains('zip-attention')).toBe(true);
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
    expect(container.textContent).toContain('Tick required confirmations and resolve any remaining file issues.');
    // JEE photo also needs its applicant confirmation before it is ready.
    const box = photo.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    const hint = 'Tick this box before downloading this file individually or with other ready files.';
    expect(box.classList.contains('zip-attention')).toBe(true);
    const description = document.getElementById(box.getAttribute('aria-describedby')!)!;
    expect(description.hidden).toBe(true);
    expect(description.textContent).toContain(hint);
    await act(async () => { box.click(); });
    expect(box.hasAttribute('aria-describedby')).toBe(false);
    expect(box.classList.contains('zip-attention')).toBe(false);
    expect(photo.textContent).not.toContain(hint);
    expect([...photo.querySelectorAll('button')].some((b) => b.textContent?.startsWith('Download'))).toBe(true);
    expect(zipButton().disabled).toBe(false);
    expect(zipButton().textContent).toContain('ready document');
    await act(async () => { box.click(); });
    expect(photo.textContent).toContain(hint);
    expect(box.classList.contains('zip-attention')).toBe(true);
    expect(zipButton().disabled).toBe(true);
  });

  it('failed file gets no individual download and does not enable ZIP', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const photo = cardFor('passport-size photograph');
    await chooseFile(photo.querySelector('input[type="file"]')!, jpegFile('small.jpg', 5_000));
    expect(photo.textContent).toContain('This file is excluded from downloads');
    expect(photo.textContent).not.toContain('Tick this box before downloading');
    expect(photo.querySelector('.zip-attention')).toBeNull();
    expect(photo.querySelector('details')?.textContent).toContain('reduce compression to meet the minimum size');
    expect(photo.textContent).toContain('Needs changes');
    expect([...photo.querySelectorAll('button')].some((b) => b.textContent?.startsWith('Download'))).toBe(false);
    expect(zipButton().disabled).toBe(true);
    expect(container.textContent).toContain('Finish the steps above to download.');
  });

  it('SSC CGL swaps signature and thumb on selection, with confirmation required even after toggling', async () => {
    const entry = profileEntryForSlug('ssc-cgl')!;
    const store = createMemoryDraftStore();
    await renderEntry(entry, store);
    const signature = cardFor('Scanned signature');
    const thumb = cardFor('Thumb impression');
    const select = thumb.querySelector('select') as HTMLSelectElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
    const answer = async (value: string, input = select) => {
      await act(async () => {
        setter.call(input, value);
        input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };
    const progress = () => {
      const match = container.textContent?.match(/(\d+) of (\d+) checklist items ready/);
      return { ready: Number(match![1]), total: Number(match![2]) };
    };
    await answer('no', cardFor('Certificate of Disability').querySelector('select')!);
    await answer('not-sure');
    expect(signature.querySelector('h3')?.textContent).toContain('Required');
    expect(progress()).toEqual({ ready: 0, total: 3 });
    // The two remaining items are the portal photo and the chosen upload.
    await answer('yes');
    const withThumb = progress();
    expect(withThumb).toEqual({ ready: 0, total: 2 });
    expect(signature.textContent).not.toContain('Required');
    expect(signature.querySelector('input')).toBeNull();
    expect(thumb.querySelector('h3')?.textContent).toContain('Required');
    await chooseFile(thumb.querySelector('input[type="file"]')!, jpegFile('thumb.jpg', 30_000));
    expect(progress()).toEqual(withThumb);
    expect(zipButton().disabled).toBe(true);
    const box = thumb.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    expect(thumb.textContent).toContain('Selected: thumb.jpg');
    expect(progress().ready).toBe(withThumb.ready + 1);
    expect(progress().total).toBe(withThumb.total);
    expect(zipButton().textContent).toBe('Download 1 ready document (JPG)');
    // Switching off the alternative brings the signature back.
    await answer('no');
    expect(thumb.textContent).toContain('Doesn’t apply to you');
    expect(signature.querySelector('h3')?.textContent).toContain('Required');
    expect(signature.querySelector('input[type="file"]')).toBeTruthy();
    expect(progress()).toEqual(withThumb);
    expect(zipButton().disabled).toBe(true);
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

    const save = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Save Draft')!;
    await act(async () => { save.click(); });
    expect(draftChecklistProgress((await store.get(entry.slug))!)).toEqual({ done: 1, total: 2 });
    await act(async () => { root!.unmount(); });
    await renderEntry(entry, store);
    await vi.waitFor(async () => {
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 0)); });
      expect(progress()).toEqual({ ready: 1, total: 2 });
    });
    expect(cardFor('Scanned signature').textContent).not.toContain('Required');
    expect(cardFor('Thumb impression').textContent).toContain('Ready');
    expect(zipButton().textContent).toBe('Download 1 ready document (JPG)');
    await answer('no', cardFor('Thumb impression').querySelector('select')!);
    expect(progress()).toEqual({ ready: 0, total: 2 });
    expect(zipButton().disabled).toBe(true);
  });

  it('only the selected SSC CGL upload can satisfy readiness or enter the ZIP, even if both files exist', async () => {
    const uploads = profileEntryForSlug('ssc-cgl')!.profile.rules.filter((r) => r.fulfillment !== 'OFFICIAL_PORTAL');
    const files = { signature: jpegFile('sign.jpg', 15_000), 'thumb-impression': jpegFile('thumb.jpg') };
    const validations = {
      signature: await validateDocument(uploads.find((r) => r.documentKey === 'signature')!, files.signature),
      'thumb-impression': await validateDocument(uploads.find((r) => r.documentKey === 'thumb-impression')!, files['thumb-impression']),
    };
    const check = (useThumb: boolean, confirmed: boolean) => evaluateChecklist(uploads,
      { 'disability-certificate-applies': false, 'thumb-impression-applies': useThumb },
      files, validations, { 'signature:document-review': true, 'thumb-impression:document-review': confirmed });
    expect(check(true, false)).toMatchObject({ ready: false, eligibleFiles: [] });
    for (const useThumb of [true, false]) {
      const result = check(useThumb, true);
      const expected = useThumb ? 'thumb-impression' : 'signature';
      expect(result.ready).toBe(true);
      expect(result.rows.filter((r) => r.applicability === 'REQUIRED').map((r) => r.documentKey)).toEqual([expected]);
      expect(result.eligibleFiles.map((f) => f.documentKey)).toEqual([expected]);
    }
    const banking = evaluateChecklist(profileEntryForSlug('ibps-po')!.profile.rules,
      { 'thumb-impression-applies': true }, {}, {}, {});
    for (const key of ['signature', 'thumb-impression']) {
      expect(banking.rows.find((r) => r.documentKey === key)?.applicability).toBe('REQUIRED');
    }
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
