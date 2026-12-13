// @vitest-environment jsdom
/**
 * Cross-device & accessibility regression tests (Phase 2 Prompt 7).
 * Structural checks only: real device, screen-reader and browser
 * verification are manual items, not claimed here.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { profileEntryForSlug } from '../modelB/profiles';
import { ToolkitProvider } from '../state/ToolkitContext';
import CustomSpecPage from './CustomSpecPage';
import ExamProfilePage from './ExamProfilePage';
// @ts-expect-error node types are not installed; vitest provides node at runtime
import { readFileSync } from 'node:fs';
// @ts-expect-error node types are not installed; vitest provides node at runtime
import { join } from 'node:path';

// @ts-expect-error process is provided by the vitest runtime
const css = readFileSync(join(process.cwd(), 'src/index.css'), 'utf8');

let container: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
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

async function render(node: React.ReactNode) {
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => { pageRoot.render(node); });
  await act(async () => { await Promise.resolve(); });
}

describe('app shell accessibility', () => {
  it('has a skip link to the main landmark and labelled navigation', async () => {
    await render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    const skip = [...container.querySelectorAll('a')]
      .find((a) => a.textContent?.includes('Skip to main content'));
    expect(skip?.getAttribute('href')).toBe('#main');
    expect(container.querySelector('main#main')).toBeTruthy();
    expect(container.querySelector('nav[aria-label="Main"]')).toBeTruthy();
    expect(container.querySelector('header')).toBeTruthy();
    expect(container.querySelector('footer')).toBeTruthy();
  });

  it('mobile menu button exposes expanded state and controls', async () => {
    await render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    const menu = [...container.querySelectorAll('button')]
      .find((b) => b.textContent === 'Menu')!;
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(menu.getAttribute('aria-controls')).toBe('mobile-nav');
    await act(async () => { menu.click(); });
    expect(container.querySelector('#mobile-nav')).toBeTruthy();
    expect(menu.getAttribute('aria-expanded')).toBe('true');
  });

  it('Escape closes the mobile menu from a focused menu link', async () => {
    await render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    const menu = [...container.querySelectorAll('button')]
      .find((b) => b.textContent === 'Menu')!;
    await act(async () => { menu.click(); });
    const link = container.querySelector<HTMLAnchorElement>('#mobile-nav a')!;
    expect(link).toBeTruthy();
    await act(async () => { link.focus(); });
    expect(document.activeElement).toBe(link);
    await act(async () => {
      link.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(container.querySelector('#mobile-nav')).toBeNull();
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(menu);
  });

  it('every button and link has an accessible name', async () => {
    await render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    for (const el of container.querySelectorAll('button, a')) {
      const name = el.getAttribute('aria-label') || el.textContent?.trim();
      expect(name, el.outerHTML.slice(0, 80)).toBeTruthy();
    }
  });
});

describe('exam page accessibility', () => {
  it('heading hierarchy starts at h1 with no skipped levels', async () => {
    await render(
      <MemoryRouter>
        <ExamProfilePage entry={profileEntryForSlug('jee-main')!} />
      </MemoryRouter>,
    );
    const levels = [...container.querySelectorAll('h1, h2, h3, h4')]
      .map((h) => Number(h.tagName[1]));
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i += 1) {
      expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    }
  });

  it('progress bar announces counts; file inputs and checkboxes are labelled with 44px targets', async () => {
    await render(
      <MemoryRouter>
        <ExamProfilePage entry={profileEntryForSlug('jee-main')!} />
      </MemoryRouter>,
    );
    const bar = container.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuetext')).toMatch(/\d+ of \d+ checklist items ready/);
    for (const input of container.querySelectorAll('input[type="file"]')) {
      expect(input.getAttribute('aria-label')).toMatch(/Choose your file for/);
    }
    for (const box of container.querySelectorAll('input[type="checkbox"]')) {
      const label = box.closest('label');
      expect(label?.textContent?.trim()).toBeTruthy();
      expect(label?.className).toContain('min-h-[44px]');
    }
    for (const select of container.querySelectorAll('select')) {
      expect(select.closest('label')?.textContent?.trim()).toBeTruthy();
    }
  });
});

describe('touch targets and focus styles in the design system', () => {
  it('buttons, chips, inputs, sliders, checkboxes and summaries meet 44px targets', () => {
    expect(css).toMatch(/\.btn-primary \{[^}]*min-h-\[44px\]/);
    expect(css).toMatch(/\.btn-secondary \{[^}]*min-h-\[44px\]/);
    expect(css).toMatch(/\.btn-ghost \{[^}]*min-h-\[44px\]/);
    expect(css).toMatch(/\.chip \{[^}]*min-h-\[44px\]/);
    expect(css).toMatch(/\.input \{[^}]*min-h-\[44px\]/);
    expect(css).toMatch(/input\[type='range'\] \{\s*min-height: 44px/);
    expect(css).toMatch(/summary \{\s*min-height: 44px/);
  });

  it('focus is visible and reduced motion is respected', () => {
    expect(css).toContain(':focus-visible');
    expect(css).toContain('prefers-reduced-motion: reduce');
  });
});

describe('batch A3 accessibility fixes', () => {
  it('A11Y-004: logo link name comes from its visible text; the E tile is hidden from AT', async () => {
    await render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    const logo = [...container.querySelectorAll('header a')]
      .find((a) => a.textContent?.includes('Exam Document Toolkit'))!;
    expect(logo.getAttribute('aria-label')).toBeNull();
    expect(logo.textContent).toContain('Exam Document Toolkit');
    const tile = [...logo.querySelectorAll('span')].find((span) => span.textContent === 'E')!;
    expect(tile.getAttribute('aria-hidden')).toBe('true');
  });

  it('A11Y-003: "No checklists yet" card is not opacity-dimmed', async () => {
    await render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    const card = [...container.querySelectorAll('a')]
      .find((a) => a.textContent?.includes('No checklists yet'))!;
    expect(card.className).not.toContain('opacity-70');
  });

  it('MOB-003: custom-spec type chips are 44px chips with aria-pressed', async () => {
    await render(
      <MemoryRouter>
        <ToolkitProvider>
          <CustomSpecPage />
        </ToolkitProvider>
      </MemoryRouter>,
    );
    const chips = [...container.querySelectorAll('button[aria-pressed]')];
    expect(chips.map((c) => c.textContent)).toEqual(
      ['Photograph', 'Signature', 'Thumb impression', 'Handwritten declaration'],
    );
    for (const chip of chips) expect(chip.className).toContain('chip');
    expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    expect(chips[1].getAttribute('aria-pressed')).toBe('false');
    await act(async () => { (chips[1] as HTMLButtonElement).click(); });
    const after = [...container.querySelectorAll('button[aria-pressed]')];
    expect(after[0].getAttribute('aria-pressed')).toBe('false');
    expect(after[1].getAttribute('aria-pressed')).toBe('true');
  });

  it('A11Y-006: input focus ring uses primary; border-strong token is at least 3:1 on white and subtle', () => {
    expect(css).toMatch(/\.input \{[^}]*focus:ring-primary(?!-subtle)/);
    const token = css.match(/--color-border-strong:\s*(#[0-9a-fA-F]{6})/)![1];
    const luminance = (hex: string) => {
      const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const ratio = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    expect(ratio(token, '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(ratio(token, '#f7f8fa')).toBeGreaterThanOrEqual(3);
    // Primary focus ring against the white field background.
    expect(ratio('#2457a7', '#ffffff')).toBeGreaterThanOrEqual(3);
  });
});
