// @vitest-environment jsdom
/**
 * Unsaved-changes navigation protection (Phase 3 Prompt 7), exercised
 * through a real data router (createMemoryRouter) so Back, Forward,
 * link and programmatic navigation all pass through useBlocker.
 * jsdom history is not a real browser; see PROJECT_STATUS limitations.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryDraftStore, type DraftStore } from '../drafts/drafts';
import { profileEntryForSlug } from '../modelB/profiles';
import ExamProfilePage from './ExamProfilePage';

let container: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom's AbortSignal is not the one Node's Request constructor
  // accepts; react-router's data router builds Requests on navigation.
  vi.stubGlobal('Request', class {
    url: string; signal: unknown; method = 'GET'; headers = new Headers();
    constructor(url: string, init?: { signal?: unknown }) {
      this.url = url; this.signal = init?.signal;
    }
  });
  vi.stubGlobal('createImageBitmap', async () => ({ width: 350, height: 450, close: () => {} }));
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

async function flush() {
  for (let i = 0; i < 20; i += 1) await act(async () => { await Promise.resolve(); });
}

async function renderExam(store: DraftStore = createMemoryDraftStore()) {
  const router = createMemoryRouter(
    [
      {
        path: '/exam',
        element: (
          <>
            <Link to="/other">Go elsewhere</Link>
            <ExamProfilePage entry={profileEntryForSlug('jee-main')!} store={store} />
          </>
        ),
      },
      { path: '/other', element: <p>Other page</p> },
    ],
    { initialEntries: ['/other', '/exam'], initialIndex: 1 },
  );
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => { pageRoot.render(<RouterProvider router={router} />); });
  await flush();
  return router;
}

async function makeDirty() {
  const select = container.querySelector('select') as HTMLSelectElement;
  await act(async () => {
    select.value = 'yes';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('unsaved-changes navigation protection', () => {
  // The guard is an in-page dialog (Stay / Leave), not window.confirm:
  // browsers and automation can suppress confirm(), which made blocked
  // navigation look silent in live QA (2026-12-12).
  function dialogButton(label: 'Stay' | 'Leave'): HTMLButtonElement | undefined {
    return [...container.querySelectorAll('button')]
      .find((b) => b.textContent === label) as HTMLButtonElement | undefined;
  }
  async function clickDialog(label: 'Stay' | 'Leave') {
    const button = dialogButton(label);
    expect(button, `dialog ${label} button`).toBeTruthy();
    await act(async () => { button!.click(); });
    await flush();
  }
  function expectDialogShown() {
    expect(container.textContent).toContain('You have unsaved changes.');
    expect(dialogButton('Stay')).toBeTruthy();
    expect(dialogButton('Leave')).toBeTruthy();
  }

  it('clean page: programmatic navigation proceeds without prompt', async () => {
    const router = await renderExam();
    await act(async () => { await router.navigate('/other'); });
    expect(container.textContent).toContain('Other page');
    expect(dialogButton('Stay')).toBeUndefined();
  });

  it('dirty Back + Stay keeps page and work; Back + Leave navigates once', async () => {
    const router = await renderExam();
    await makeDirty();
    await act(async () => { await router.navigate(-1); });
    await flush();
    expectDialogShown();
    expect(container.textContent).not.toContain('Other page');
    await clickDialog('Stay');
    expect((container.querySelector('select') as HTMLSelectElement).value).toBe('yes');

    await act(async () => { await router.navigate(-1); });
    await flush();
    expectDialogShown();
    await clickDialog('Leave');
    expect(container.textContent).toContain('Other page');
  });

  it('dirty Forward + Stay keeps page; Forward + Leave proceeds exactly once', async () => {
    const router = await renderExam();
    await act(async () => { await router.navigate('/other'); });
    await act(async () => { await router.navigate(-1); });
    await flush();
    await makeDirty();
    await act(async () => { await router.navigate(1); }); // genuine Forward
    await flush();
    expectDialogShown();
    expect(container.textContent).not.toContain('Other page');
    await clickDialog('Stay');
    expect((container.querySelector('select') as HTMLSelectElement).value).toBe('yes');
    await act(async () => { await router.navigate(1); });
    await flush();
    expectDialogShown();
    await clickDialog('Leave');
    expect(container.textContent).toContain('Other page');
  });

  it('dirty programmatic navigation + Stay keeps page; Leave proceeds', async () => {
    const router = await renderExam();
    await makeDirty();
    await act(async () => { await router.navigate('/other'); });
    await flush();
    expectDialogShown();
    expect(container.textContent).not.toContain('Other page');
    await clickDialog('Stay');
    await act(async () => { await router.navigate('/other'); });
    await flush();
    expectDialogShown();
    await clickDialog('Leave');
    expect(container.textContent).toContain('Other page');
  });

  it('repeated attempts: cancelled navigation leaves no stale blocker', async () => {
    const router = await renderExam();
    await makeDirty();
    for (let i = 0; i < 3; i += 1) {
      await act(async () => { await router.navigate('/other'); });
      await flush();
      expectDialogShown();
      await clickDialog('Stay');
      expect(container.textContent).not.toContain('Other page');
      expect((container.querySelector('select') as HTMLSelectElement).value).toBe('yes');
    }
    await act(async () => { await router.navigate('/other'); });
    await flush();
    await clickDialog('Leave');
    expect(container.textContent).toContain('Other page');
    // Exactly one history step back returns to the exam (no duplicates).
    await act(async () => { await router.navigate(-1); });
    await flush();
    expect(container.textContent).not.toContain('Other page');
  });

  it('dirty link click shows the dialog; Stay keeps the page', async () => {
    await renderExam();
    await makeDirty();
    const link = [...container.querySelectorAll('a')]
      .find((a) => a.textContent === 'Go elsewhere') as HTMLAnchorElement;
    await act(async () => { link.click(); });
    await flush();
    expectDialogShown();
    await clickDialog('Stay');
    expect(container.textContent).not.toContain('Other page');
  });

  it('dialog traps Tab/Shift+Tab, Escape means Stay, focus is restored (A11Y-002)', async () => {
    await renderExam();
    await makeDirty();
    const link = [...container.querySelectorAll('a')]
      .find((a) => a.textContent === 'Go elsewhere') as HTMLAnchorElement;
    link.focus();
    await act(async () => { link.click(); });
    await flush();
    expectDialogShown();
    const dialog = container.querySelector('[role="alertdialog"]')!;
    expect(dialog.getAttribute('aria-describedby')).toBe('unsaved-changes-description');
    expect(document.getElementById('unsaved-changes-description')?.textContent)
      .toContain('Leave without saving');
    // Initial focus is Stay; Tab cycles to Leave and back, never out.
    expect(document.activeElement).toBe(dialogButton('Stay'));
    const pressTab = async (shiftKey = false) => {
      await act(async () => {
        document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', {
          key: 'Tab', shiftKey, bubbles: true, cancelable: true,
        }));
      });
    };
    await pressTab();
    expect(document.activeElement).toBe(dialogButton('Leave'));
    await pressTab();
    expect(document.activeElement).toBe(dialogButton('Stay'));
    await pressTab(true);
    expect(document.activeElement).toBe(dialogButton('Leave'));
    // Escape = Stay: dialog closes, page and work stay, focus returns
    // to the link that triggered the navigation.
    await act(async () => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', {
        key: 'Escape', bubbles: true, cancelable: true,
      }));
    });
    await flush();
    expect(dialogButton('Stay')).toBeUndefined();
    expect(container.textContent).not.toContain('Other page');
    expect(document.activeElement).toBe(link);
  });

  it('beforeunload guard active while dirty, inactive after save', async () => {
    await renderExam();
    const fireBeforeUnload = () => {
      const event = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
      window.dispatchEvent(event);
      return event;
    };
    expect(fireBeforeUnload().defaultPrevented).toBe(false); // clean
    await makeDirty();
    const dirtyEvent = new Event('beforeunload', { cancelable: true }) as BeforeUnloadEvent;
    const returnValueSetter = vi.fn();
    Object.defineProperty(dirtyEvent, 'returnValue', { set: returnValueSetter, configurable: true });
    window.dispatchEvent(dirtyEvent);
    expect(dirtyEvent.defaultPrevented).toBe(true);
    expect(returnValueSetter).toHaveBeenCalledWith('');
    const save = [...container.querySelectorAll('button')]
      .find((b) => b.textContent === 'Save Draft') as HTMLButtonElement;
    await act(async () => { save.click(); });
    await flush();
    expect(fireBeforeUnload().defaultPrevented).toBe(false); // clean again
  });

  it('successful save clears guard; failed save keeps it', async () => {
    let fail = true;
    const inner = createMemoryDraftStore();
    const store: DraftStore = {
      ...inner,
      put: async (draft) => { if (fail) throw new Error('nope'); await inner.put(draft); },
    };
    const router = await renderExam(store);
    await makeDirty();
    const save = [...container.querySelectorAll('button')]
      .find((b) => b.textContent === 'Save Draft') as HTMLButtonElement;
    await act(async () => { save.click(); });
    await flush();
    await act(async () => { await router.navigate('/other'); });
    await flush();
    expectDialogShown(); // guard active
    await clickDialog('Stay');

    fail = false;
    await act(async () => { save.click(); });
    await flush();
    await act(async () => { await router.navigate('/other'); });
    await flush();
    expect(container.textContent).toContain('Other page');
    expect(dialogButton('Stay')).toBeUndefined();
  });
});
