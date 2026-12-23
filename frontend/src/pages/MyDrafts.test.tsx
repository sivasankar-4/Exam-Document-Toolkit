// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, StaticRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryDraftStore, DAY_MS, type DraftStore, type ExamDraft } from '../drafts/drafts';
import { confirmationKey } from '../modelB/policy';
import { EXAM_PROFILE_ENTRIES } from '../modelB/profiles';
import MyDraftsPage, { DraftCard, draftChecklistProgress } from './MyDrafts';

const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

let container: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
});

afterEach(async () => {
  const currentRoot = root;
  root = undefined;
  if (currentRoot) await act(async () => currentRoot.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function jeeDraft(overrides: Partial<ExamDraft> = {}): ExamDraft {
  return {
    slug: 'jee-main',
    label: 'JEE Main 2027',
    savedAt: NOW - DAY_MS,
    files: {
      photo: { blob: new Blob(['x'], { type: 'image/jpeg' }), name: 'photo.jpg' },
      signature: { blob: new Blob(['y'], { type: 'image/jpeg' }), name: 'sign.jpg' },
    },
    confirmations: {},
    ...overrides,
  };
}

async function renderPage(store: DraftStore) {
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => {
    pageRoot.render(
      <MemoryRouter>
        <MyDraftsPage store={store} />
      </MemoryRouter>,
    );
    await new Promise((resolve) => window.setTimeout(resolve, 0));
  });
}

function buttonWithText(scope: ParentNode, text: string): HTMLButtonElement | undefined {
  return Array.from(scope.querySelectorAll('button'))
    .find((button) => button.textContent?.trim() === text);
}

function renderCard(draft: ExamDraft) {
  return renderToStaticMarkup(
    <StaticRouter location="/drafts">
      <DraftCard draft={draft} now={NOW} onDelete={() => {}} />
    </StaticRouter>,
  );
}

/** Every applicant-confirmation ticked, as a saved ready draft would hold. */
function allConfirmations(slug: string): Record<string, boolean> {
  const entry = EXAM_PROFILE_ENTRIES.find((candidate) => candidate.slug === slug)!;
  const confirmations: Record<string, boolean> = {};
  for (const rule of entry.profile.rules) {
    for (const check of rule.checks) {
      if (check.kind === 'APPLICANT_CONFIRMATION') {
        confirmations[confirmationKey(rule.documentKey, check.checkKey)] = true;
      }
    }
  }
  return confirmations;
}

describe('My Drafts cards (owner directions, 2026-12-08)', () => {
  it('uses the exam page checklist definition — same total and wording (live-QA fix 2026-12-12)', () => {
    // JEE Main exam page: "1 of 8 checklist items ready" for one ready
    // photo. My Drafts must agree, not count required files only.
    const oneReady = jeeDraft({
      files: { photo: { blob: new Blob(['x'], { type: 'image/jpeg' }), name: 'photo.jpg' } },
      confirmations: allConfirmations('jee-main'),
    });
    expect(draftChecklistProgress(oneReady)).toEqual({ done: 1, total: 8 });
    expect(renderCard(oneReady)).toContain('1 of 8 checklist items ready');
    // Files without their confirmations ticked are not ready yet.
    expect(draftChecklistProgress(jeeDraft())).toEqual({ done: 0, total: 8 });
    expect(draftChecklistProgress(jeeDraft({ slug: 'no-such-exam' }))).toBeNull();
  });

  it('shows the exam, progress, saved and expiry dates, Resume and Delete', () => {
    const html = renderCard(jeeDraft({ confirmations: allConfirmations('jee-main') }));
    expect(html).toContain('JEE Main 2027');
    expect(html).toContain('2 of 8 checklist items ready');
    expect(html).toContain('Saved 8 Dec 2026');
    expect(html).toContain('Expires 7 Jan 2027');
    expect(html).toContain('href="/exams/jee-main"');
    expect(html).toContain('Resume');
    expect(html).toContain('Delete');
    expect(html).not.toContain('save again to keep it');
  });

  it('warns when the draft is about to expire', () => {
    const html = renderCard(jeeDraft({ savedAt: NOW - 28 * DAY_MS }));
    expect(html).toContain('Expires in 2 days — save again to keep it.');
  });

  it('explains that expired drafts are removed when a relevant page is opened', () => {
    const html = renderToStaticMarkup(
      <StaticRouter location="/drafts">
        <MyDraftsPage store={createMemoryDraftStore()} />
      </StaticRouter>,
    );

    expect(html).toContain('Drafts expire 30 days after the last save and are removed the next time you open My Drafts or that exam page.');
    expect(html).not.toContain('Drafts are deleted automatically after 30 days.');
  });
});

describe('My Drafts delete confirmation focus', () => {
  it('focuses the safe Keep option (not delete), describes it, restores focus on cancel and on Escape', async () => {
    const store = createMemoryDraftStore();
    await store.put(jeeDraft({ savedAt: Date.now() }));
    await renderPage(store);

    const card = container.querySelector('article');
    if (!card) throw new Error('Draft card was not rendered.');
    const deleteButton = buttonWithText(card, 'Delete');
    if (!deleteButton) throw new Error('Delete button was not rendered.');

    deleteButton.focus();
    await act(async () => deleteButton.click());

    const confirmButton = buttonWithText(card, 'Yes, delete');
    if (!confirmButton) throw new Error('Confirmation button was not rendered.');
    const cancelButton = buttonWithText(card, 'Keep it');
    if (!cancelButton) throw new Error('Cancel button was not rendered.');
    // A11Y-011: initial focus is the safe option, never "Yes, delete".
    expect(document.activeElement).toBe(cancelButton);
    const descriptionId = cancelButton.getAttribute('aria-describedby');
    if (!descriptionId) throw new Error('Confirmation prompt is not associated with the action.');
    expect(document.getElementById(descriptionId)?.textContent).toBe('Delete this draft?');

    await act(async () => cancelButton.click());
    expect(document.activeElement).toBe(buttonWithText(card, 'Delete'));

    // Escape cancels too and returns focus to Delete.
    await act(async () => buttonWithText(card, 'Delete')!.click());
    expect(document.activeElement).toBe(buttonWithText(card, 'Keep it'));
    await act(async () => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
    });
    expect(buttonWithText(card, 'Yes, delete')).toBeUndefined();
    expect(document.activeElement).toBe(buttonWithText(card, 'Delete'));
  });

  it('delete-all focuses Keep them, Escape restores focus, and deleting all focuses the heading', async () => {
    const store = createMemoryDraftStore();
    await store.put(jeeDraft({ savedAt: Date.now() }));
    await renderPage(store);
    const button = (label: string) => [...container.querySelectorAll('button')]
      .find((b) => b.textContent === label) as HTMLButtonElement;

    await act(async () => { button('Delete all drafts').click(); });
    expect(document.activeElement).toBe(button('Keep them'));
    await act(async () => {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
    });
    expect(document.activeElement).toBe(button('Delete all drafts'));

    await act(async () => { button('Delete all drafts').click(); });
    await act(async () => {
      button('Yes, delete all').click();
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });
    expect(container.textContent).toContain('No drafts yet');
    expect(document.activeElement).toBe(container.querySelector('h1'));
  });

  it('focuses the next draft after deletion and the heading after the last draft', async () => {
    const store = createMemoryDraftStore();
    const now = Date.now();
    await store.put(jeeDraft({ slug: 'focus-test-first', label: 'First draft', savedAt: now }));
    await store.put(jeeDraft({
      slug: 'focus-test-second',
      label: 'Second draft',
      savedAt: now - DAY_MS,
    }));
    await renderPage(store);

    const firstCard = Array.from(container.querySelectorAll('article'))
      .find((card) => card.querySelector('h2')?.textContent === 'First draft');
    if (!firstCard) throw new Error('First draft card was not rendered.');
    const firstDelete = buttonWithText(firstCard, 'Delete');
    if (!firstDelete) throw new Error('First Delete button was not rendered.');
    firstDelete.focus();
    await act(async () => firstDelete.click());

    const firstConfirm = buttonWithText(firstCard, 'Yes, delete');
    if (!firstConfirm) throw new Error('First confirmation button was not rendered.');
    await act(async () => {
      firstConfirm.click();
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    const remainingCard = container.querySelector('article');
    if (!remainingCard) throw new Error('Second draft card was not rendered.');
    expect(remainingCard.querySelector('h2')?.textContent).toBe('Second draft');
    const remainingDelete = buttonWithText(remainingCard, 'Delete');
    if (!remainingDelete) throw new Error('Second Delete button was not rendered.');
    expect(document.activeElement).toBe(remainingDelete);

    await act(async () => remainingDelete.click());
    const finalConfirm = buttonWithText(remainingCard, 'Yes, delete');
    if (!finalConfirm) throw new Error('Final confirmation button was not rendered.');
    await act(async () => {
      finalConfirm.click();
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    expect(container.querySelector('article')).toBeNull();
    expect(document.activeElement).toBe(container.querySelector('h1'));
  });
});

describe('My Drafts storage failures', () => {
  async function renderPage(store: DraftStore) {
    const pageRoot = createRoot(container);
    root = pageRoot;
    await act(async () => {
      pageRoot.render(<MemoryRouter><MyDraftsPage store={store} /></MemoryRouter>);
    });
    for (let i = 0; i < 50 && container.textContent?.includes('Loading your drafts'); i += 1) {
      await act(async () => { await Promise.resolve(); });
    }
  }
  const button = (label: string) => [...container.querySelectorAll('button')]
    .find((b) => b.textContent === label) as HTMLButtonElement;

  it('loading failure is not an empty list and retry works', async () => {
    let fail = true;
    const inner = createMemoryDraftStore();
    await inner.put(jeeDraft());
    const store: DraftStore = {
      ...inner,
      all: async () => { if (fail) throw new Error('IndexedDB could not be opened.'); return inner.all(); },
    };
    await renderPage(store);
    expect(container.textContent).toContain('unavailable');
    expect(container.textContent).not.toContain('No drafts yet');
    fail = false;
    await act(async () => { button('Try again').click(); });
    for (let i = 0; i < 50 && !container.textContent?.includes('JEE Main 2027'); i += 1) {
      await act(async () => { await Promise.resolve(); });
    }
    expect(container.textContent).toContain('JEE Main 2027');
  });

  it('failed deletion keeps the draft visible with an error', async () => {
    const inner = createMemoryDraftStore();
    await inner.put(jeeDraft());
    const store: DraftStore = { ...inner, remove: async () => { throw new Error('nope'); } };
    await renderPage(store);
    await act(async () => { button('Delete').click(); });
    await act(async () => { button('Yes, delete').click(); });
    for (let i = 0; i < 50 && !container.textContent?.includes('could not be deleted'); i += 1) {
      await act(async () => { await Promise.resolve(); });
    }
    expect(container.textContent).toContain('could not be deleted');
    expect(container.textContent).toContain('JEE Main 2027');
  });

  it('failed delete-all keeps the list', async () => {
    const inner = createMemoryDraftStore();
    await inner.put(jeeDraft());
    const store: DraftStore = { ...inner, clear: async () => { throw new Error('nope'); } };
    await renderPage(store);
    await act(async () => { button('Delete all drafts').click(); });
    await act(async () => { button('Yes, delete all').click(); });
    for (let i = 0; i < 50 && !container.textContent?.includes('could not be deleted'); i += 1) {
      await act(async () => { await Promise.resolve(); });
    }
    expect(container.textContent).toContain('JEE Main 2027');
    expect(container.textContent).not.toContain('No drafts yet');
  });
});
