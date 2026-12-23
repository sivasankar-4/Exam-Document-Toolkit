// @vitest-environment jsdom
/** Numeric input modes (Phase 4 Prompt 3). */
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import SpecForm from './SpecForm';

describe('SpecForm numeric fields', () => {
  it('uses numeric keyboards for pixels and decimal keyboards for KB', async () => {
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
    expect([...container.querySelectorAll('input')].map((input) => input.inputMode))
      .toEqual(['numeric', 'numeric', 'decimal', 'decimal']);
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });
});
