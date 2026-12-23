// @vitest-environment jsdom

import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

let container: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('scrollTo', vi.fn());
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

async function renderApp(path = '/') {
  const appRoot = createRoot(container);
  root = appRoot;
  await act(async () => {
    appRoot.render(
      <StrictMode>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </StrictMode>,
    );
  });
}

describe('App focus management', () => {
  it.each(['/how-it-works', '/#faq'])('keeps the FAQ in view from %s', async (path) => {
    const scrolled: string[] = [];
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value(this: HTMLElement) { scrolled.push(this.id); },
    });
    try {
      vi.mocked(window.scrollTo).mockImplementation(() => { scrolled.push('top'); });
      await renderApp(path);
      if (path === '/how-it-works') {
        const link = container.querySelector<HTMLAnchorElement>('footer a[href="/#faq"]')!;
        await act(async () => link.click());
      }
      const faq = container.querySelector('#faq')!;
      expect(faq.querySelector('h2')?.textContent).toBe('Frequently asked questions');
      expect(scrolled[scrolled.length - 1]).toBe('faq');
      expect(document.activeElement).toBe(faq);
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
    }
  });

  it('makes the skip-link main target programmatically focusable, not tabbable', async () => {
    await renderApp();

    const main = container.querySelector('main');
    expect(main?.tabIndex).toBe(-1);
  });

  it('focuses the new route heading without moving focus for a same-route control', async () => {
    await renderApp();

    const initialHeading = container.querySelector('main h1');
    const menu = container.querySelector<HTMLButtonElement>('button[aria-controls="mobile-nav"]');
    if (!initialHeading || !menu) throw new Error('Home page navigation was not rendered.');

    menu.focus();
    await act(async () => menu.click());
    expect(document.activeElement).toBe(menu);
    expect(container.querySelector('main h1')).toBe(initialHeading);

    const examinationsLink = container.querySelector<HTMLAnchorElement>(
      'nav[aria-label="Main"] a[href="/exams"]',
    );
    if (!examinationsLink) throw new Error('Examinations navigation link was not rendered.');

    await act(async () => {
      examinationsLink.dispatchEvent(new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        button: 0,
      }));
      await new Promise((resolve) => window.setTimeout(resolve, 50));
    });

    const nextHeading = container.querySelector<HTMLElement>('main h1');
    expect(nextHeading?.textContent).not.toBe(initialHeading.textContent);
    expect(nextHeading?.tabIndex).toBe(-1);
    expect(document.activeElement).toBe(nextHeading);
  });
});
