// @vitest-environment jsdom
/** Numeric input modes (Phase 4 Prompt 3). */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import SpecForm from './SpecForm';

describe('SpecForm numeric fields', () => {
  it('all four numeric fields use inputMode="numeric"', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        <SpecForm
          initial={{ key: 'photo', label: 'Photo', widthPx: 350, heightPx: 450, minSizeBytes: 10000, maxSizeBytes: 200000 } as never}
          onChange={() => {}}
        />,
      );
    });
    const numeric = [...container.querySelectorAll('input[type="number"]')];
    expect(numeric).toHaveLength(4);
    for (const input of numeric) expect(input.getAttribute('inputmode')).toBe('numeric');
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
});
