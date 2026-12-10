// @vitest-environment jsdom
/** Slug-based profile loading (Phase 4 Prompt 2 correction). */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ExamProfilePage from './ExamProfilePage';


let container: HTMLDivElement;
let root: Root | undefined;
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
});
afterEach(async () => {
  const current = root; root = undefined;
  if (current) await act(async () => current.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
async function flush() {
  await vi.waitFor(() => {
    expect(container.textContent).not.toContain('Loading exam requirements');
  }, { timeout: 5000, interval: 10 });
}
async function renderSlug(slug: string) {
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => {
    pageRoot.render(<MemoryRouter><ExamProfilePage slug={slug} /></MemoryRouter>);
  });
  await flush();
}

describe('slug profile loading', () => {
  it('valid slug loads the correct profile', async () => {
    await renderSlug('jee-main');
    expect(container.textContent).toContain('Prepare your JEE Main documents');
  });
  it('import rejection shows failure state, not stuck loading', async () => {
    vi.resetModules();
    vi.doMock('../modelB/profiles', () => { throw new Error('chunk load failed'); });
    const { default: FreshPage } = await import('./ExamProfilePage');
    const pageRoot = createRoot(container);
    root = pageRoot;
    await act(async () => {
      pageRoot.render(<MemoryRouter><FreshPage slug="jee-main" /></MemoryRouter>);
    });
    await flush();
    expect(container.textContent).toContain('could not be found or loaded');
    vi.doUnmock('../modelB/profiles');
  });
  it('unknown slug shows not-found state, not indefinite loading', async () => {
    await renderSlug('no-such-exam');
    expect(container.textContent).toContain('could not be found or loaded');
    expect(container.textContent).not.toContain('Loading exam requirements');
  });
});
