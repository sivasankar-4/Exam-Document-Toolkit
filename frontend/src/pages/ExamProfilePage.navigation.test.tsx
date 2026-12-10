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
  it('clean page: programmatic navigation proceeds without prompt', async () => {
    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    const router = await renderExam();
    await act(async () => { await router.navigate('/other'); });
    expect(container.textContent).toContain('Other page');
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('dirty Back + Stay keeps page and work; Back + Leave navigates once', async () => {
    const confirmSpy = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmSpy);
    const router = await renderExam();
    await makeDirty();
    await act(async () => { await router.navigate(-1); });
    await flush();
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(container.textContent).not.toContain('Other page');
    expect((container.querySelector('select') as HTMLSelectElement).value).toBe('yes');

    confirmSpy.mockReturnValue(true);
    await act(async () => { await router.navigate(-1); });
    await flush();
    expect(container.textContent).toContain('Other page');
  });

  it('dirty Forward + Stay keeps page; Forward + Leave proceeds exactly once', async () => {
    const confirmSpy = vi.fn(() => true);
    vi.stubGlobal('confirm', confirmSpy);
    const router = await renderExam();
    // Future entry exists (/other is behind us); go Back clean, then
    // Forward back to the exam, dirty it, Back is not the test here:
    // create a future entry by navigating to /other cleanly first.
    await act(async () => { await router.navigate('/other'); });
    await act(async () => { await router.navigate(-1); });
    await flush();
    await makeDirty();
    confirmSpy.mockReturnValue(false);
    await act(async () => { await router.navigate(1); }); // genuine Forward
    await flush();
    expect(confirmSpy).toHaveBeenCalled();
    expect(container.textContent).not.toContain('Other page');
    expect((container.querySelector('select') as HTMLSelectElement).value).toBe('yes');
    confirmSpy.mockReturnValue(true);
    await act(async () => { await router.navigate(1); });
    await flush();
    expect(container.textContent).toContain('Other page');
  });

  it('dirty programmatic navigation + Stay keeps page; Leave proceeds', async () => {
    const confirmSpy = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmSpy);
    const router = await renderExam();
    await makeDirty();
    await act(async () => { await router.navigate('/other'); });
    await flush();
    expect(container.textContent).not.toContain('Other page');
    confirmSpy.mockReturnValue(true);
    await act(async () => { await router.navigate('/other'); });
    await flush();
    expect(container.textContent).toContain('Other page');
  });

  it('repeated attempts: cancelled navigation leaves no stale blocker', async () => {
    const confirmSpy = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmSpy);
    const router = await renderExam();
    await makeDirty();
    for (let i = 0; i < 3; i += 1) {
      await act(async () => { await router.navigate('/other'); });
      await flush();
      expect(container.textContent).not.toContain('Other page');
      expect((container.querySelector('select') as HTMLSelectElement).value).toBe('yes');
    }
    expect(confirmSpy).toHaveBeenCalledTimes(3);
    confirmSpy.mockReturnValue(true);
    await act(async () => { await router.navigate('/other'); });
    await flush();
    expect(container.textContent).toContain('Other page');
    // Exactly one history step back returns to the exam (no duplicates).
    await act(async () => { await router.navigate(-1); });
    await flush();
    expect(container.textContent).not.toContain('Other page');
  });

  it('dirty link click is blocked on Stay', async () => {
    const confirmSpy = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmSpy);
    await renderExam();
    await makeDirty();
    const link = [...container.querySelectorAll('a')]
      .find((a) => a.textContent === 'Go elsewhere') as HTMLAnchorElement;
    await act(async () => { link.click(); });
    await flush();
    expect(confirmSpy).toHaveBeenCalled();
    expect(container.textContent).not.toContain('Other page');
  });

  it('beforeunload guard active while dirty, inactive after save', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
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
    const confirmSpy = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmSpy);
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
    expect(container.textContent).not.toContain('Other page'); // guard active

    fail = false;
    await act(async () => { save.click(); });
    await flush();
    confirmSpy.mockClear();
    await act(async () => { await router.navigate('/other'); });
    await flush();
    expect(container.textContent).toContain('Other page');
    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
