// Scroll management for client-side navigation (Phase 2, D1).
//
// Plain BrowserRouter does no scroll handling: forward navigation kept the
// previous page's scroll position, and hash links (footer "FAQ" -> /#faq)
// never scrolled to their target. This manager is the whole policy, kept
// free of React and the DOM so it can be unit-tested with a fake
// environment; App.tsx wires it to the real window.
//
// Policy:
// - PUSH / REPLACE to a new route: scroll to the top, unless the URL has a
//   hash whose element exists — then scroll that element into view.
// - POP (browser Back/Forward): restore the scroll position saved for that
//   history entry, or the top if none was saved.
// - First load with a hash (direct visit to /#faq): scroll to the element.
// Positions are tracked per history-entry key, updated continuously from
// scroll events so Back restores where the applicant actually left the page.
// Focus is never moved: keyboard navigation and the skip link behave
// exactly as before.

export interface ScrollEnvironment {
  scrollTo(x: number, y: number): void;
  getScrollY(): number;
  findElementById(id: string): { scrollIntoView(): void } | null;
  /** Subscribe to scroll events; returns an unsubscribe function. */
  addScrollListener(callback: () => void): () => void;
}

export interface ScrollLocation {
  key: string;
  hash: string;
}

export type ScrollNavigationType = 'POP' | 'PUSH' | 'REPLACE';

export function hashTargetId(hash: string): string {
  const id = hash.slice(1);
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

export function createScrollManager(env: ScrollEnvironment) {
  const positions = new Map<string, number>();
  let currentKey: string | null = null;
  let started = false;

  function scrollToHash(hash: string): boolean {
    if (!hash) return false;
    const element = env.findElementById(hashTargetId(hash));
    if (!element) return false;
    element.scrollIntoView();
    return true;
  }

  return {
    /** Begin tracking scroll positions. Returns a cleanup function. */
    start(): () => void {
      return env.addScrollListener(() => {
        if (currentKey !== null) positions.set(currentKey, env.getScrollY());
      });
    },

    onNavigate(location: ScrollLocation, navigationType: ScrollNavigationType): void {
      // StrictMode replays the initial effect. It isn't a Back/Forward
      // navigation and mustn't restore zero over the first hash scroll.
      if (navigationType === 'POP' && currentKey === location.key) return;
      const isFirstLoad = !started;
      started = true;
      if (currentKey !== null && currentKey !== location.key) {
        positions.set(currentKey, env.getScrollY());
      }
      currentKey = location.key;

      if (navigationType === 'POP' && !isFirstLoad) {
        env.scrollTo(0, positions.get(location.key) ?? 0);
        return;
      }
      if (scrollToHash(location.hash)) return;
      env.scrollTo(0, 0);
    },
  };
}

/** The real browser environment, used by App.tsx. */
export function browserScrollEnvironment(): ScrollEnvironment {
  return {
    scrollTo: (x, y) => window.scrollTo(x, y),
    getScrollY: () => window.scrollY,
    findElementById: (id) => document.getElementById(id),
    addScrollListener: (callback) => {
      // We restore positions ourselves on POP; stop the browser from also
      // trying, which would fight the manager.
      if ('scrollRestoration' in window.history) {
        window.history.scrollRestoration = 'manual';
      }
      window.addEventListener('scroll', callback, { passive: true });
      return () => window.removeEventListener('scroll', callback);
    },
  };
}
