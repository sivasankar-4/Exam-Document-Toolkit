// @vitest-environment jsdom
/**
 * Width-only / height-only custom size (live-verified 2026-12-14):
 * giving only Width must resize to exactly that width with height
 * following the image shape (and vice versa), not keep the old size.
 * Source image stub is 800 × 1000 px.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToolkitProvider } from '../state/ToolkitContext';
import ImageTool from './ImageTool';
import { blankSpec } from './SpecForm';
import type { DocumentSpec } from '../types';

let container: HTMLDivElement;
let root: Root | undefined;

function stubBrowserImageApis() {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  if (typeof Blob.prototype.arrayBuffer !== 'function') {
    Blob.prototype.arrayBuffer = function arrayBuffer(this: Blob) {
      return new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(this);
      });
    };
  }
  URL.createObjectURL = vi.fn(() => 'blob:stub');
  URL.revokeObjectURL = vi.fn();
  // Encoded stubs carry their canvas size in bytes 4-7 (see toBlob), so
  // validation measures the real output size; anything else is the source.
  vi.stubGlobal('createImageBitmap', async (blob: Blob) => {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const width = (bytes[4] << 8) | bytes[5];
    const height = (bytes[6] << 8) | bytes[7];
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && width > 0 && height > 0) {
      return { width, height, close() {} };
    }
    return { width: 800, height: 1000, close() {} };
  });
  class StubImage {
    naturalWidth = 800;
    naturalHeight = 1000;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_value: string) {
      queueMicrotask(() => this.onload?.());
    }
  }
  vi.stubGlobal('Image', StubImage);
  HTMLCanvasElement.prototype.getContext = function getContext() {
    return {
      fillStyle: '', filter: '',
      fillRect() {}, save() {}, restore() {},
      translate() {}, scale() {}, rotate() {}, drawImage() {},
    };
  } as never;
  HTMLCanvasElement.prototype.toBlob = function toBlob(
    this: HTMLCanvasElement,
    callback: (blob: Blob | null) => void,
    type?: string,
    quality?: number,
  ) {
    (globalThis as { __exports?: unknown[] }).__exports = [
      ...((globalThis as { __exports?: unknown[] }).__exports ?? []),
      { width: this.width, height: this.height },
    ];
    const size = Math.round(this.width * this.height * (quality ?? 0.9) * 0.5) + 100;
    const data = new Uint8Array(size);
    data.set([0xff, 0xd8, 0xff, 0xe0,
      (this.width >> 8) & 0xff, this.width & 0xff,
      (this.height >> 8) & 0xff, this.height & 0xff]);
    callback(new Blob([data], { type: type ?? 'image/jpeg' }));
  } as never;
}

beforeEach(() => {
  stubBrowserImageApis();
  (globalThis as { __exports?: unknown[] }).__exports = [];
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

async function render(spec: DocumentSpec) {
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => {
    pageRoot.render(
      <ToolkitProvider>
        <ImageTool spec={spec} variant="photo" hideDimensionControls />
      </ToolkitProvider>,
    );
  });
}

function specWith(overrides: Partial<DocumentSpec>): DocumentSpec {
  return {
    ...blankSpec('custom-photo', 'PHOTOGRAPH', 'Photograph', 350, 450),
    minSizeBytes: null,
    maxSizeBytes: null,
    ...overrides,
  };
}

async function choosePhoto() {
  const data = new Uint8Array(50_000);
  data.set([0xff, 0xd8, 0xff, 0xe0]);
  const input = container.querySelector('input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, 'files', {
    value: [new File([data], 'photo.jpg', { type: 'image/jpeg' })],
    configurable: true,
  });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

async function prepare() {
  const btn = [...container.querySelectorAll('button')]
    .find((b) => b.textContent?.includes('Prepare file')) as HTMLButtonElement;
  await act(async () => { btn.click(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
}

describe('single-dimension custom size', () => {
  it('width only: output is exactly that width, height follows the shape', async () => {
    await render(specWith({ widthPx: 400, heightPx: null }));
    await choosePhoto();
    // 800 × 1000 scaled to width 400 → 400 × 500, not the old 800 × 1000.
    expect(container.textContent).toContain('Output: 400 × 500 px');
    await prepare();
    const exports = (globalThis as { __exports?: Array<{ width: number; height: number }> }).__exports!;
    expect(exports.length).toBeGreaterThan(0);
    expect(exports[exports.length - 1]).toEqual({ width: 400, height: 500 });
    expect(container.textContent).toContain('Exact width');
    expect(container.textContent).not.toContain('Exact width✕FAIL');
  });

  it('height only: output is exactly that height, width follows the shape', async () => {
    await render(specWith({ widthPx: null, heightPx: 500 }));
    await choosePhoto();
    expect(container.textContent).toContain('Output: 400 × 500 px');
    await prepare();
    const exports = (globalThis as { __exports?: Array<{ width: number; height: number }> }).__exports!;
    expect(exports.length).toBeGreaterThan(0);
    expect(exports[exports.length - 1]).toEqual({ width: 400, height: 500 });
    expect(container.textContent).toContain('Exact height');
    expect(container.textContent).not.toContain('Exact height✕FAIL');
  });

  it('both dimensions given: unchanged exact-size behaviour', async () => {
    await render(specWith({ widthPx: 350, heightPx: 450 }));
    await choosePhoto();
    expect(container.textContent).toContain('Output: 350 × 450 px');
  });
});
