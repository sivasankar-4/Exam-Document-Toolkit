// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import IndependentTools from '../pages/IndependentTools';
import * as image from '../processing/image';
import { inspectWebp } from '../processing/webp';

// These synthetic chunks exercise preflight only. The UI tests stub browser
// decoding and canvas so delayed work and cancellation are deterministic.
const ascii = (s: string) => Array.from(s, c => c.charCodeAt(0));
const le = (n: number) => [n & 255, n >>> 8 & 255, n >>> 16 & 255, n >>> 24];
const chunk = (tag: string, bytes: number[]) =>
  [...ascii(tag), ...le(bytes.length), ...bytes, ...(bytes.length % 2 ? [0] : [])];
const lossless = (width = 80, height = 100) =>
  chunk('VP8L', [0x2f, ...le((width - 1) | ((height - 1) << 14))]);
const extended = (flags = 0) => chunk('VP8X', [flags, 0, 0, 0, 79, 0, 0, 99, 0, 0]);
function sample(...chunks: number[][]) {
  const data = [...ascii('WEBP'), ...chunks.flat()];
  const bytes = new Uint8Array([...ascii('RIFF'), ...le(data.length), ...data]);
  const file = new File([bytes], 'Document sample.webp', { type: 'image/webp' });
  file.arrayBuffer = async () => bytes.buffer;
  return file;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('checks dimensions in simple and extended lossy and lossless WebP containers', async () => {
  const lossy = chunk('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, 80, 0, 100, 0]);
  for (const data of [lossy, lossless()]) {
    for (const file of [sample(data), sample(extended(), data)]) {
      expect(await inspectWebp(file)).toEqual({ width: 80, height: 100 });
    }
  }
  expect(await inspectWebp(sample(lossless(4000, 2000)))).toEqual({ width: 4000, height: 2000 });
});

it('rejects malformed, animated and oversized inputs before decoding', async () => {
  for (const file of [sample(extended(2), lossless()), sample(chunk('ANIM', []), lossless()),
    sample(chunk('ANMF', []), lossless())]) {
    await expect(inspectWebp(file)).rejects.toThrow('Animated');
  }
  for (const file of [sample(), sample(extended(), lossless(20, 10)), sample(lossless(), lossless()),
    sample(chunk('VP8L', [0x2f])), sample([0, 1, 2, 3, ...le(100)])]) {
    await expect(inspectWebp(file)).rejects.toThrow('valid WebP');
  }
  for (const file of [sample(lossless(4097, 10)), sample(lossless(4000, 2001))]) {
    await expect(inspectWebp(file)).rejects.toThrow('8 megapixels');
  }
  const large = sample(lossless());
  Object.defineProperty(large, 'size', { value: 10_000_001 });
  large.arrayBuffer = vi.fn();
  await expect(inspectWebp(large)).rejects.toThrow('10 MB');
  expect(large.arrayBuffer).not.toHaveBeenCalled();
});

it('converts from Independent tools, respects alpha, drops stale output and ignores cancelled work', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const ctx = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
  const decoded = document.createElement('img');
  Object.defineProperties(decoded, { naturalWidth: { value: 80 }, naturalHeight: { value: 100 } });
  const load = vi.spyOn(image, 'loadImage').mockResolvedValue(decoded);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb, type) => cb(new Blob(['bytes'], { type })));
  const save = vi.spyOn(image, 'downloadBlob').mockImplementation(() => {});
  const button = () => container.querySelector<HTMLButtonElement>('section[aria-labelledby="webp-heading"] button')!;
  const click = () => act(async () => button().click());
  const pick = async (file: File) => {
    const input = container.querySelector<HTMLInputElement>('#webp-file')!;
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })));
  };
  try {
    await act(async () => root.render(<MemoryRouter><IndependentTools /></MemoryRouter>));
    expect(container.querySelectorAll('a.card')).toHaveLength(6);
    expect(button().disabled).toBe(true);
    await pick(sample(lossless()));
    await click();
    expect(ctx.fillStyle).toBe('#fff');
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 80, 100);
    expect(button().textContent).toBe('Download JPG');
    await click();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ type: 'image/jpeg' }), 'document-sample.jpg');
    const format = container.querySelector<HTMLSelectElement>('select[aria-label="Output format"]')!;
    format.value = 'PNG';
    await act(async () => format.dispatchEvent(new Event('change', { bubbles: true })));
    expect(button().textContent).toBe('Convert');
    let finish!: (img: HTMLImageElement) => void;
    load.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await click();
    expect(button().textContent).toBe('Cancel');
    await click();
    await act(async () => finish(decoded));
    expect(button().textContent).toBe('Convert');
    await click();
    expect(ctx.fillRect).toHaveBeenCalledTimes(1);
    expect(button().textContent).toBe('Download PNG');
    await click();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ type: 'image/png' }), 'document-sample.png');
    await pick(sample(extended(2), lossless()));
    expect(button().textContent).toBe('Convert');
    await click();
    expect(container.querySelector('[role=alert]')?.textContent).toContain('Animated');
    expect(button().textContent).toBe('Convert');
  } finally {
    await act(async () => root.unmount());
  }
});
