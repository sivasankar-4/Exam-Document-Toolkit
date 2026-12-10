// @vitest-environment jsdom
/**
 * Draft restore race regression tests (Phase 3 Prompt 3). The store's
 * get() is a controlled promise, so restoration timing is deterministic.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryDraftStore, type DraftStore, type ExamDraft } from '../drafts/drafts';
import { profileEntryForSlug } from '../modelB/profiles';
import ExamProfilePage from './ExamProfilePage';

let container: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('createImageBitmap', async () => ({ width: 350, height: 450, close: () => {} }));
  if (!Blob.prototype.arrayBuffer) {
    Blob.prototype.arrayBuffer = function arrayBuffer() {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(this);
      });
    };
  }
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

function jpeg(name: string, bytes = 50_000): File {
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, 0xff]);
  return new File([data], name, { type: 'image/jpeg' });
}

function savedDraft(): ExamDraft {
  return {
    slug: 'jee-main',
    label: 'JEE Main',
    savedAt: Date.now(),
    files: {
      photo: { blob: jpeg('saved-photo.jpg'), name: 'saved-photo.jpg' },
      signature: { blob: jpeg('saved-signature.jpg'), name: 'saved-signature.jpg' },
    },
    confirmations: {},
  };
}

/** Store whose get() resolves only when the test releases it. */
function deferredStore() {
  let release!: (draft: ExamDraft | undefined) => void;
  let reject!: (error: Error) => void;
  const gate = new Promise<ExamDraft | undefined>((res, rej) => { release = res; reject = rej; });
  const inner = createMemoryDraftStore();
  let getCalls = 0;
  const store: DraftStore = {
    ...inner,
    get: () => { getCalls += 1; return gate; },
  };
  return { store, release, reject, getCalls: () => getCalls };
}

async function render(store: DraftStore) {
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => {
    pageRoot.render(
      <MemoryRouter>
        <ExamProfilePage entry={profileEntryForSlug('jee-main')!} store={store} />
      </MemoryRouter>,
    );
  });
  return pageRoot;
}

function cardFor(label: string): HTMLElement {
  const card = [...container.querySelectorAll('article, section, div')]
    .filter((el) => el.querySelector('h3')?.textContent?.includes(label))
    .sort((a, b) => a.textContent!.length - b.textContent!.length)[0];
  if (!card) throw new Error(`card not found: ${label}`);
  return card as HTMLElement;
}

async function choose(label: string, file: File) {
  const input = cardFor(label).querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await flushUntil(() => container.textContent?.includes(file.name) ?? false);
}

/** Deterministic synchronization: flush microtasks inside act() until
 *  the observable state arrives. No arbitrary sleeps. */
async function flushUntil(condition: () => boolean) {
  for (let i = 0; i < 100 && !condition(); i += 1) {
    await act(async () => { await Promise.resolve(); });
  }
  expect(condition()).toBe(true);
}

async function settle() {
  await flushUntil(() => !(container.textContent?.includes('Checking your file…') ?? false));
}

describe('draft restore race', () => {
  it('normal restore: saved files restore when user makes no changes', async () => {
    const { store, release } = deferredStore();
    await render(store);
    await act(async () => { release(savedDraft()); });
    await settle();
    expect(container.textContent).toContain('saved-photo.jpg');
    expect(container.textContent).toContain('Draft restored');
  });

  it('file selected during restoration wins over the delayed restore', async () => {
    const { store, release } = deferredStore();
    await render(store);
    await choose('passport-size photograph', jpeg('my-new-photo.jpg'));
    await act(async () => { release(savedDraft()); });
    await settle();
    expect(container.textContent).toContain('my-new-photo.jpg');
    expect(container.textContent).not.toContain('saved-photo.jpg');
  });

  it('partial interaction: modified file preserved, untouched file restored', async () => {
    const { store, release } = deferredStore();
    await render(store);
    await choose('passport-size photograph', jpeg('my-new-photo.jpg'));
    await act(async () => { release(savedDraft()); });
    await settle();
    expect(container.textContent).toContain('my-new-photo.jpg');
    expect(container.textContent).toContain('saved-signature.jpg');
  });

  it('replacing a file while restoration is pending keeps the replacement', async () => {
    const { store, release } = deferredStore();
    await render(store);
    await choose('passport-size photograph', jpeg('first-choice.jpg'));
    await choose('passport-size photograph', jpeg('replacement.jpg'));
    await act(async () => { release(savedDraft()); });
    await settle();
    expect(container.textContent).toContain('replacement.jpg');
    expect(container.textContent).not.toContain('first-choice.jpg');
    expect(container.textContent).not.toContain('saved-photo.jpg');
    expect(container.textContent).toContain('saved-signature.jpg');
  });

  it('confirmation changed during restoration is not overwritten', async () => {
    const { store, release } = deferredStore();
    await render(store);
    const portalBox = [...container.querySelectorAll('input[type="checkbox"]')]
      .find((box) => box.closest('label')?.textContent?.includes('I completed this step')) as HTMLInputElement;
    expect(portalBox).toBeTruthy();
    await act(async () => { portalBox.click(); });
    expect(portalBox.checked).toBe(true);
    const draft = savedDraft();
    // Saved draft says every portal step was NOT done; the user's
    // tick during restoration must win over that saved false.
    const entry = profileEntryForSlug('jee-main')!;
    for (const rule of entry.profile.rules) {
      if (rule.fulfillment === 'OFFICIAL_PORTAL') {
        draft.confirmations[entry.portalProgressKey(rule.documentKey)] = false;
      }
    }
    await act(async () => { release(draft); });
    await settle();
    const after = [...container.querySelectorAll('input[type="checkbox"]')]
      .find((box) => box.closest('label')?.textContent?.includes('I completed this step')) as HTMLInputElement;
    expect(after.checked).toBe(true);
  });

  it('saved conditional answers restore and update requirements', async () => {
    const { store, release } = deferredStore();
    await render(store);
    const draft = savedDraft();
    draft.answers = { 'disability-or-udid-applies': false };
    await act(async () => { release(draft); });
    await settle();
    expect(cardFor('Disability certificate').textContent).toContain('Doesn’t apply to you');
  });

  it('answer changed during restoration wins; untouched answers restore', async () => {
    const { store, release } = deferredStore();
    await render(store);
    const select = cardFor('Disability certificate').querySelector('select') as HTMLSelectElement;
    await act(async () => {
      select.value = 'yes';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const draft = savedDraft();
    draft.answers = {
      'disability-or-udid-applies': false,
      'writing-limitation-applies': false,
    };
    await act(async () => { release(draft); });
    await settle();
    const after = cardFor('Disability certificate').querySelector('select') as HTMLSelectElement;
    expect(after.value).toBe('yes');
    expect(cardFor('physical limitation').textContent).toContain('Doesn’t apply to you');
  });

  it('answers-only draft restores answers and conditional UI', async () => {
    const { store, release } = deferredStore();
    await render(store);
    await act(async () => {
      release({
        slug: 'jee-main', label: 'JEE Main', savedAt: Date.now(),
        files: {}, confirmations: {},
        answers: { 'disability-or-udid-applies': false },
      });
    });
    await settle();
    expect(cardFor('Disability certificate').textContent).toContain('Doesn’t apply to you');
  });

  it('dirty remains set after user answer change during restoration', async () => {
    const { store, release } = deferredStore();
    await render(store);
    const select = cardFor('Disability certificate').querySelector('select') as HTMLSelectElement;
    await act(async () => {
      select.value = 'yes';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const draft = savedDraft();
    draft.answers = { 'disability-or-udid-applies': false, 'writing-limitation-applies': false };
    await act(async () => { release(draft); });
    await settle();
    expect((cardFor('Disability certificate').querySelector('select') as HTMLSelectElement).value).toBe('yes');
    expect(cardFor('physical limitation').textContent).toContain('Doesn’t apply to you');
    // Unsaved-changes safeguard is armed only while dirty: leaving via
    // an in-app link must prompt. window.confirm returning false blocks.
    const confirmSpy = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmSpy);
    const link = container.querySelector('a[href="/exams"]') as HTMLAnchorElement | null
      ?? [...container.querySelectorAll('a')].find((a) => a.getAttribute('href')?.startsWith('/'));
    expect(link).toBeTruthy();
    await act(async () => { link!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
    expect(confirmSpy).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('save shows progress, blocks duplicates, success only after commit', async () => {
    let releasePut!: () => void;
    let putCalls = 0;
    const inner = createMemoryDraftStore();
    const store: DraftStore = {
      ...inner,
      get: async () => undefined,
      put: () => { putCalls += 1; return new Promise<void>((res) => { releasePut = res; }); },
    };
    await render(store);
    await choose('passport-size photograph', jpeg('my-photo.jpg'));
    const save = [...container.querySelectorAll('button')]
      .find((b) => b.textContent === 'Save Draft') as HTMLButtonElement;
    await act(async () => { save.click(); });
    expect(container.textContent).toContain('Saving draft…');
    expect(save.disabled).toBe(true);
    await act(async () => { save.click(); });
    expect(putCalls).toBe(1);
    expect(container.textContent).not.toContain('Draft saved on this device.');
    await act(async () => { releasePut(); });
    await flushUntil(() => container.textContent?.includes('Draft saved on this device.') ?? false);
    expect(save.disabled).toBe(false);
  });

  it('save failure shows error, keeps work and dirty, retry succeeds', async () => {
    let fail = true;
    const inner = createMemoryDraftStore();
    const store: DraftStore = {
      ...inner,
      get: async () => undefined,
      put: async (draft) => {
        if (fail) throw new DOMException('full', 'QuotaExceededError');
        await inner.put(draft);
      },
    };
    await render(store);
    await choose('passport-size photograph', jpeg('my-photo.jpg'));
    const save = [...container.querySelectorAll('button')]
      .find((b) => b.textContent === 'Save Draft') as HTMLButtonElement;
    await act(async () => { save.click(); });
    await flushUntil(() => container.textContent?.includes('storage is full') ?? false);
    expect(container.textContent).not.toContain('Draft saved on this device.');
    expect(container.textContent).toContain('my-photo.jpg');
    fail = false;
    await act(async () => { save.click(); });
    await flushUntil(() => container.textContent?.includes('Draft saved on this device.') ?? false);
  });

  it('edit during in-flight save keeps page dirty; clean save clears it', async () => {
    let releasePut!: () => void;
    const inner = createMemoryDraftStore();
    const store: DraftStore = {
      ...inner,
      get: async () => undefined,
      put: () => new Promise<void>((res) => { releasePut = res; }),
    };
    await render(store);
    await choose('passport-size photograph', jpeg('my-photo.jpg'));
    const save = [...container.querySelectorAll('button')]
      .find((b) => b.textContent === 'Save Draft') as HTMLButtonElement;
    const confirmSpy = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmSpy);
    const leaveLink = () => [...container.querySelectorAll('a')]
      .find((a) => a.getAttribute('href') === '/tools') as HTMLAnchorElement;

    // Save, then change an answer while it is pending.
    await act(async () => { save.click(); });
    const select = cardFor('Disability certificate').querySelector('select') as HTMLSelectElement;
    await act(async () => {
      select.value = 'yes';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await act(async () => { releasePut(); });
    await flushUntil(() => container.textContent?.includes('Draft saved on this device.') ?? false);
    await act(async () => { leaveLink().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
    expect(confirmSpy).toHaveBeenCalled(); // still dirty

    // Save again with no edits during flight: dirty clears.
    confirmSpy.mockClear();
    await act(async () => { save.click(); });
    await act(async () => { releasePut(); });
    await flushUntil(() => !save.disabled);
    await act(async () => { leaveLink().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
    expect(confirmSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('file replaced during in-flight save keeps page dirty', async () => {
    let releasePut!: () => void;
    const inner = createMemoryDraftStore();
    const store: DraftStore = {
      ...inner,
      get: async () => undefined,
      put: () => new Promise<void>((res) => { releasePut = res; }),
    };
    await render(store);
    await choose('passport-size photograph', jpeg('first.jpg'));
    const save = [...container.querySelectorAll('button')]
      .find((b) => b.textContent === 'Save Draft') as HTMLButtonElement;
    await act(async () => { save.click(); });
    await choose('passport-size photograph', jpeg('second.jpg'));
    await act(async () => { releasePut(); });
    await flushUntil(() => container.textContent?.includes('Draft saved on this device.') ?? false);
    const confirmSpy = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmSpy);
    const link = [...container.querySelectorAll('a')]
      .find((a) => a.getAttribute('href') === '/tools') as HTMLAnchorElement;
    await act(async () => { link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
    expect(confirmSpy).toHaveBeenCalled();
    expect(container.textContent).toContain('second.jpg');
    vi.unstubAllGlobals();
  });

  it('restore failure leaves user-selected files intact', async () => {
    const { store, reject } = deferredStore();
    await render(store);
    await choose('passport-size photograph', jpeg('my-new-photo.jpg'));
    await act(async () => { reject(new Error('storage unavailable')); });
    await settle();
    expect(container.textContent).toContain('my-new-photo.jpg');
  });

  it('repeated renders during restoration do not duplicate or overwrite', async () => {
    const { store, release, getCalls } = deferredStore();
    const pageRoot = await render(store);
    await choose('passport-size photograph', jpeg('my-new-photo.jpg'));
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        pageRoot.render(
          <MemoryRouter>
            <ExamProfilePage entry={profileEntryForSlug('jee-main')!} store={store} />
          </MemoryRouter>,
        );
      });
    }
    // Restore started once on mount; rerenders must not re-trigger it.
    expect(getCalls()).toBe(1);
    await act(async () => { release(savedDraft()); });
    await settle();
    expect(container.textContent).toContain('my-new-photo.jpg');
    expect(container.textContent).not.toContain('saved-photo.jpg');
    expect(container.textContent?.match(/Draft restored/g)).toHaveLength(1);
    expect(getCalls()).toBe(1);
  });
});
