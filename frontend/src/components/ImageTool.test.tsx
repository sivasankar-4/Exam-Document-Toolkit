// @vitest-environment jsdom
/**
 * Document preparation tool regression tests (Phase 2 Task 3):
 * requirement-context sync, stale-result clearing, invalid files and
 * retry, remove/reset, KB convention, and unspecified-spec honesty.
 * Canvas primitives are stubbed; the tool, encoder and validation are real.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentSpec } from '../types';
import { formatBytes } from '../types';
import { ToolkitProvider, useToolkit } from '../state/ToolkitContext';
import ImageTool from './ImageTool';
import SpecForm, { blankSpec } from './SpecForm';
import ImageToolPage from '../pages/ImageToolPage';
import CustomSpecPage from '../pages/CustomSpecPage';
import { profileEntryForSlug } from '../modelB/profiles';
import ExamProfilePage from '../pages/ExamProfilePage';
import { compareSignature, signatureGuide } from './SignatureGuide';
import { encodeToRangeWith } from '../processing/encodeRange';
import { computeRenderPlan, DEFAULT_TRANSFORM } from '../processing/cropMath';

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
  vi.stubGlobal('createImageBitmap', async () => ({ width: 800, height: 1000, close() {} }));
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
  // Recording 2D context: every paint operation is logged on its canvas
  // so tests can compare preview vs export geometry deterministically.
  // This verifies the operation sequence and dimensions the code issues;
  // it does not verify real browser pixels.
  HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement) {
    const canvas = this as HTMLCanvasElement & { __ops?: unknown[][]; __ctx?: unknown };
    if (!canvas.__ctx) {
      canvas.__ops = [];
      const registry = globalThis as { __canvases?: HTMLCanvasElement[] };
      registry.__canvases = [...(registry.__canvases ?? []), this];
      const record = (name: string) => (...args: unknown[]) => {
        canvas.__ops!.push([name, ...args.filter((a) => typeof a === 'number')]);
      };
      canvas.__ctx = {
        fillStyle: '', filter: '',
        fillRect: record('fillRect'), save: record('save'), restore: record('restore'),
        translate: record('translate'), scale: record('scale'), rotate: record('rotate'),
        drawImage: record('drawImage'),
      };
    }
    return canvas.__ctx;
  } as never;
  HTMLCanvasElement.prototype.toBlob = function toBlob(
    this: HTMLCanvasElement,
    callback: (blob: Blob | null) => void,
    type?: string,
    quality?: number,
  ) {
    (globalThis as { __exports?: unknown[] }).__exports = [
      ...((globalThis as { __exports?: unknown[] }).__exports ?? []),
      { width: this.width, height: this.height, ops: (this as HTMLCanvasElement & { __ops?: unknown[][] }).__ops ?? [] },
    ];
    // Deterministic size: grows with quality and pixel count.
    const size = Math.round(this.width * this.height * (quality ?? 0.9) * 0.5) + 100;
    callback(new Blob([new Uint8Array(size)], { type: type ?? 'image/jpeg' }));
  } as never;
}

beforeEach(() => {
  stubBrowserImageApis();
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
  const pageRoot = root ?? createRoot(container);
  root = pageRoot;
  await act(async () => {
    pageRoot.render(<ToolkitProvider>{node}</ToolkitProvider>);
  });
}
function photoSpec(overrides: Partial<DocumentSpec> = {}): DocumentSpec {
  return {
    ...blankSpec('custom-photo', 'PHOTOGRAPH', 'Photograph', 350, 450),
    minSizeBytes: 10_000,
    maxSizeBytes: 200_000,
    ...overrides,
  };
}
function jpegFile(name = 'photo.jpg', bytes = 50_000): File {
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, 0xff, 0xe0]);
  return new File([data], name, { type: 'image/jpeg' });
}
async function choose(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}
function button(text: string): HTMLButtonElement | undefined {
  return [...container.querySelectorAll('button')]
    .find((b) => b.textContent?.includes(text)) as HTMLButtonElement | undefined;
}
async function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

// Keep the encoded bytes fixed while the active requirements change. Use
// the real encoder, file signature detection, size checks and result UI.
function stubSmallJpeg(width: number, height: number) {
  vi.stubGlobal('createImageBitmap', async () => ({ width, height, close() {} }));
  HTMLCanvasElement.prototype.toBlob = (callback) => callback(jpegFile('prepared.jpg', 2_800));
}

async function prepareAndCheck(status: 'PASS' | 'FAIL') {
  await act(async () => { button('Prepare file')!.click(); });
  await vi.waitFor(async () => {
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); });
    expect(container.querySelector('h3 + [aria-label]')?.getAttribute('aria-label')).toBe(`Status: ${status}`);
  });
}

async function selectOption(selector: string, value: string) {
  const select = container.querySelector<HTMLSelectElement>(selector)!;
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

describe('Signature notice comparisons', () => {
  const select = () => container.querySelector<HTMLSelectElement>('#signature-exam')!;
  const open = async (query = '') => {
    await render(<MemoryRouter initialEntries={['/tools/signature' + query]}><ImageToolPage variant="signature" /></MemoryRouter>);
    await act(async () => { await vi.dynamicImportSettled(); });
  };

  it.each([
    ['jee-main', 'jee-main-2027-session-1', '100', 'No pixel dimensions stated', ['9', '83']],
    ['ibps-po', 'ibps-po-crp-xvi', '20', '140 × 60 px preferred', ['40', '42']],
  ] as const)('uses the actual %s checklist link, keeps review separate and links to the evidence', async (slug, id, max, hint, pages) => {
    const entry = profileEntryForSlug(slug)!;
    await render(<MemoryRouter><ExamProfilePage entry={entry} /></MemoryRouter>);
    const href = container.querySelector<HTMLAnchorElement>('a[href^="/tools/signature?"]')!.getAttribute('href')!;
    expect(href).toBe(`/tools/signature?preset=${id}&minKb=10&maxKb=${max}`);
    await render(<div />);
    await open(href.slice(href.indexOf('?')));
    expect(select().value).toBe(id);
    expect(container.textContent).toContain(hint);
    expect(container.textContent).toContain('Applications closed · Sources checked 31 Dec 2026');
    expect(container.textContent).toContain('Later changes are unverified');
    for (const page of pages) {
      const link = container.querySelector<HTMLAnchorElement>(`details a[href$="#page=${page}"]`)!;
      expect(new URL(link.href).hostname).toBe(slug === 'jee-main' ? 'cdnbbsr.s3waas.gov.in' : 'www.ibps.in');
    }
    expect(container.querySelector<HTMLInputElement>('#spec-custom-signature-max-size-kb')!.value).toBe(max);
  });

  it.each(['?preset=ibps-po-crp-xvi&minKb=1&maxKb=20', '?preset=fake&minKb=10&maxKb=100'])(
    'keeps unverified links custom (%s)', async query => {
      await open(query);
      expect(select().value).toBe('');
      expect(container.textContent).toContain('limits are unverified');
      expect(container.textContent).not.toContain('Sources checked');
    });

  it('refuses missing evidence and a different session', () => {
    const entry = profileEntryForSlug('jee-main')!;
    const profile = entry.profile;
    expect(signatureGuide({ ...entry, profile: { ...profile, sources: [] } })).toBeNull();
    expect(signatureGuide({ ...entry, profile: { ...profile, scope: { ...profile.scope, sessionKey: 'session-2' } } })).toBeNull();
  });

  it.each([['jee-main', 100000], ['ibps-po', 20000]] as const)(
    'uses inclusive %s limits and exact bytes independent of preferred pixels', (slug, max) => {
      const guide = signatureGuide(profileEntryForSlug(slug)!)!;
      for (const [bytes, ok] of [[9999, false], [10000, true], [10001, true], [max - 1, true], [max, true], [max + 1, false]] as const) {
        const result = compareSignature(guide, { sizeBytes: bytes, detectedFormat: 'JPEG' });
        expect(result.matches, String(bytes)).toBe(ok);
      }
      expect(compareSignature(guide, { sizeBytes: 15000, detectedFormat: 'PNG' }).matches).toBe(false);
    });

  it('keeps a live inspection URL across attribution changes and releases each result exactly once', async () => {
    let sequence = 0;
    URL.createObjectURL = vi.fn(() => 'blob:preview-' + ++sequence);
    const released = (url: string) => vi.mocked(URL.revokeObjectURL).mock.calls.filter(([s]) => s === url).length;
    const spec = blankSpec('custom-signature', 'SIGNATURE', 'Signature', 280, 120);
    const guide = signatureGuide(profileEntryForSlug('ibps-po')!)!;
    const editor = (linked: boolean) => <ImageTool variant="signature" spec={spec}
      signatureGuide={linked ? { ...guide } : undefined} />;
    const preview = () => container.querySelector<HTMLImageElement>('img[alt="Prepared signature"]')!.src;
    stubSmallJpeg(280, 120);
    await render(editor(false));
    await choose(container.querySelector('input[type="file"]')!, jpegFile());
    await prepareAndCheck('PASS');
    await render(editor(true));
    const first = preview();
    await render(editor(true));
    expect(preview()).toBe(first);
    expect(released(first)).toBe(0);
    expect(button('Download anyway')).toBeTruthy();
    await act(async () => { button('Prepare file')!.click(); });
    await vi.waitFor(async () => {
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)); });
      expect(preview()).not.toBe(first);
    });
    const second = preview();
    expect(released(first)).toBe(1);
    expect(released(second)).toBe(0);
    await act(async () => { button('Reset edits')!.click(); });
    expect(released(second)).toBe(1);
    expect(button('Download')).toBeUndefined();
    await prepareAndCheck('PASS');
    const last = preview();
    await render(<div />);
    expect(released(last)).toBe(1);
  });

  it('keeps the file and zoom while switching, explains the encoded output and invalidates on edits', async () => {
    await open();
    expect(select().value).toBe('');
    await choose(container.querySelector('input[type="file"]')!, jpegFile('synthetic.jpg'));
    const zoom = container.querySelector<HTMLInputElement>('input[aria-label="Zoom"]')!;
    await setInputValue(zoom, '1.5');
    await selectOption('#signature-exam', 'ibps-po-crp-xvi');
    stubSmallJpeg(280, 120);
    HTMLCanvasElement.prototype.toBlob = cb => cb(jpegFile('encoded.jpg', 10000));
    await prepareAndCheck('PASS');
    const report = () => container.querySelector('section[aria-label="Signature comparison"]');
    expect(report()?.textContent).toContain('10,000 bytes');
    expect(report()?.textContent).toContain('Near a boundary');
    expect(report()?.textContent).toContain('280 × 120 px');
    expect(report()?.textContent).toContain('140 × 60 px preferred');
    expect(report()?.textContent).toContain('Review · differs from preferred size');
    expect(report()?.textContent).toContain('Check yourself');
    expect(report()?.textContent).toContain('black ink');
    expect(report()?.textContent).toContain('Acceptance is not guaranteed');
    expect(report()?.querySelector('img')?.style.width).toBe('280px');
    expect(button('Download anyway')).toBeUndefined();
    await selectOption('#signature-exam', 'jee-main-2027-session-1');
    expect(button('Download')).toBeUndefined();
    expect(report()).toBeNull();
    expect(zoom.isConnected && zoom.value).toBe('1.5');
    expect(container.textContent).toContain('synthetic.jpg');
    expect(container.textContent).not.toContain('140 × 60 px preferred');
    const min = container.querySelector<HTMLInputElement>('#spec-custom-signature-min-size-kb')!;
    await setInputValue(min, '2');
    expect(container.textContent).toContain('Custom settings. The notice limits');
    stubSmallJpeg(280, 120);
    await prepareAndCheck('PASS');
    expect(container.textContent).toContain('Editor settings only');
    expect(report()?.textContent).toContain('2,800 bytes');
    expect(report()?.textContent).toContain('Below minimum');
    expect(report()?.textContent).not.toContain('preferred size');
    expect(button('Download anyway')).toBeTruthy();
    await selectOption('#spec-custom-signature-format', 'PNG');
    expect(report()).toBeNull();
    expect(button('Download')).toBeUndefined();
    await selectOption('#signature-exam', '');
    expect(container.textContent).not.toContain('Sources checked');
    expect(container.querySelector<HTMLInputElement>('#spec-custom-signature-min-size-kb')!.value).toBe('');
  });
});

describe('requirement context and output size', () => {
  it('output size follows requirement-form dimension edits', async () => {
    const spec = photoSpec();
    let current = spec;
    await render(
      <>
        <SpecForm initial={spec} variant="photo" onChange={(next) => { current = next; }} />
      </>,
    );
    // Re-render tool with the edited spec, as ImageToolPage does.
    const widthInput = container.querySelector('#spec-custom-photo-width') as HTMLInputElement;
    await setInputValue(widthInput, '200');
    expect(current.widthPx).toBe(200);
    await render(<ImageTool spec={current} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile());
    expect(container.textContent).toContain('Output: 200 × 450 px');
  });

  it('exam preset KB range converts at 1 KB = 1,000 bytes', async () => {
    await render(
      <MemoryRouter initialEntries={['/tools/photo?preset=jee-main&minKb=10&maxKb=200']}>
        <ImageToolPage variant="photo" />
      </MemoryRouter>,
    );
    expect(container.textContent).toContain('10–200 KB');
    // Spec summary shows the byte range under the same convention.
    expect(container.textContent).toContain('10.0 KB – 200.0 KB');
    const maxInput = container.querySelector('#spec-custom-photo-max-size-kb') as HTMLInputElement;
    expect(maxInput.value).toBe('200');
  });

  it('formatBytes uses the disclosed 1 KB = 1,000 bytes convention', () => {
    expect(formatBytes(200_000)).toBe('200.0 KB');
    expect(formatBytes(10_000)).toBe('10.0 KB');
    expect(formatBytes(999)).toBe('999 B');
    expect(formatBytes(1_500_000)).toBe('1.50 MB');
  });

  it('starting dimensions are labelled unconfirmed for every variant', async () => {
    for (const variant of ['signature', 'thumb', 'declaration'] as const) {
      const current = root;
      root = undefined;
      if (current) await act(async () => current.unmount());
      await render(
        <MemoryRouter>
          <ImageToolPage variant={variant} />
        </MemoryRouter>,
      );
      expect(container.textContent, variant).toContain(
        'Starting dimensions are examples.',
      );
    }
  });

  it('SpecForm warns when minimum exceeds maximum and keeps zero distinct from blank', async () => {
    let current: DocumentSpec | null = null;
    await render(
      <SpecForm initial={photoSpec()} variant="photo" onChange={(next) => { current = next; }} />,
    );
    await setInputValue(container.querySelector('#spec-custom-photo-min-size-kb') as HTMLInputElement, '300');
    expect(container.textContent).toContain('minimum size is larger than the maximum');
    await setInputValue(container.querySelector('#spec-custom-photo-width') as HTMLInputElement, '0');
    expect(current!.widthPx).toBe(0);
    expect(container.textContent).toContain('greater than zero for width');
    await setInputValue(container.querySelector('#spec-custom-photo-width') as HTMLInputElement, '');
    expect(current!.widthPx).toBeNull();
  });

  it('distinguishes a custom-only PASS from the SSC CGL size preset and restores the original checks', async () => {
    await render(
      <MemoryRouter initialEntries={['/tools/signature?preset=ssc-cgl-2026&minKb=10&maxKb=20']}>
        <ImageToolPage variant="signature" />
      </MemoryRouter>,
    );
    await act(async () => { await vi.dynamicImportSettled(); });
    const min = container.querySelector<HTMLInputElement>('#spec-custom-signature-min-size-kb')!;
    const max = container.querySelector<HTMLInputElement>('#spec-custom-signature-max-size-kb')!;
    const source = () => container.querySelector('dl div:last-child dd')?.textContent;
    expect(source()).toContain('SSC CGL 2026 (published guidance)');
    stubSmallJpeg(280, 120);
    await choose(container.querySelector('input[type="file"]')!, jpegFile('signature.jpg'));
    await prepareAndCheck('FAIL');
    expect(container.textContent).toContain('Compression is automatic');
    expect(container.textContent).not.toContain('less compression');

    await setInputValue(min, '2');
    expect(source()).toBe('Custom size limits');
    expect(container.textContent).not.toContain('published guidance');
    expect(button('Download')).toBeUndefined();
    await prepareAndCheck('PASS');
    expect(container.textContent).toContain('outside the SSC CGL 2026 preset (10–20 KB)');
    expect(container.textContent).toContain('Exam acceptance is not guaranteed');
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(jpegFile('inside.jpg', 12_000));
    await prepareAndCheck('PASS');
    expect(container.textContent).not.toContain('outside the SSC CGL');
    expect(container.textContent).not.toContain('The size check uses your custom limits.');
    stubSmallJpeg(280, 120);

    await setInputValue(max, '25');
    await setInputValue(min, '10');
    expect(source()).toBe('Custom size limits');
    await act(async () => { button('Reset size limits')!.click(); });
    expect([min.value, max.value]).toEqual(['10', '20']);
    expect(source()).toContain('SSC CGL 2026 (published guidance)');
    expect(container.textContent).not.toContain('custom limits');
    await prepareAndCheck('FAIL');
    await setInputValue(min, '');
    expect(source()).toBe('Custom size limits');
    await setInputValue(min, '10');
    expect(source()).toContain('published guidance');
  });

  it('never treats an edited URL as a published exam range', async () => {
    await render(
      <MemoryRouter initialEntries={['/tools/signature?preset=ssc-cgl-2026&minKb=2&maxKb=20']}>
        <ImageToolPage variant="signature" />
      </MemoryRouter>,
    );
    await act(async () => { await vi.dynamicImportSettled(); });
    expect(container.textContent).toContain('Custom size limits');
    expect(container.textContent).not.toContain('published guidance');
  });

  it('blocks both Prepare buttons for inverted bounds, then accepts equality and clears a stale PASS', async () => {
    await render(<MemoryRouter><CustomSpecPage /></MemoryRouter>);
    const min = container.querySelector<HTMLInputElement>('#spec-custom-photo-min-size-kb')!;
    const max = container.querySelector<HTMLInputElement>('#spec-custom-photo-max-size-kb')!;
    const prepare = () => [...container.querySelectorAll('button')].filter((b) => b.textContent === 'Prepare file');
    await setInputValue(min, '100');
    await setInputValue(max, '10');
    stubSmallJpeg(350, 450);
    await choose(container.querySelector('input[type="file"]')!, jpegFile());
    expect(prepare()).toHaveLength(1);
    expect(prepare().every((b) => b.disabled)).toBe(true);
    expect(min.getAttribute('aria-invalid')).toBe('true');
    expect(max.getAttribute('aria-invalid')).toBe('true');
    expect(container.textContent).toContain('Minimum size exceeds maximum size');
    await act(async () => { prepare().forEach((b) => b.click()); });
    expect(container.textContent).not.toContain('File check results');
    expect(button('Download')).toBeUndefined();

    await setInputValue(min, '2.8');
    await setInputValue(max, '2.8');
    expect(prepare().every((b) => !b.disabled)).toBe(true);
    await prepareAndCheck('PASS');
    expect(container.textContent).toContain('Prepared image: 350 \u00d7 450 px');
    await setInputValue(min, '2.801');
    expect(button('Download')).toBeUndefined();
    expect(container.textContent).not.toContain('Prepared image:');
    expect(container.textContent).not.toContain('PASS');
    expect(prepare().every((b) => b.disabled)).toBe(true);

    await setInputValue(max, '');
    await prepareAndCheck('FAIL');
    expect(button('Download anyway')).toBeDefined();
    expect(container.querySelector('h3 + [aria-label]')?.closest('details')?.open).toBe(true);
    expect(container.textContent).toContain('You can download a copy, but fix the failed checks before submitting.');
    await setInputValue(min, '');
    await setInputValue(max, '2.799');
    await prepareAndCheck('FAIL');
    await setInputValue(max, '');
    await prepareAndCheck('PASS');
  });

  it.each(['min', 'max'])('rejects invalid %s KB values after preparation until cleared', async (bound) => {
    await render(<MemoryRouter><CustomSpecPage /></MemoryRouter>);
    const input = container.querySelector<HTMLInputElement>('#spec-custom-photo-' + bound + '-size-kb')!;
    stubSmallJpeg(350, 450);
    await choose(container.querySelector('input[type="file"]')!, jpegFile());
    await prepareAndCheck('PASS');
    for (const value of ['0', '-1', '0.0001', 'invalid']) {
      await setInputValue(input, value);
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toContain('positive size');
      expect(button('Prepare file')?.disabled).toBe(true);
      expect(button('Download')).toBeUndefined();
      expect(container.textContent).not.toContain('PASS');
    }
    await setInputValue(input, '');
    expect(input.getAttribute('aria-invalid')).toBe('false');
    await prepareAndCheck('PASS');
  });

  it('compares a 1.001 KB maximum at the exact 1001-byte boundary', async () => {
    await render(<MemoryRouter><CustomSpecPage /></MemoryRouter>);
    await setInputValue(container.querySelector('#spec-custom-photo-max-size-kb')!, '1.001');
    stubSmallJpeg(350, 450);
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(jpegFile('prepared.jpg', 1001));
    await choose(container.querySelector('input[type="file"]')!, jpegFile());
    await prepareAndCheck('PASS');
    HTMLCanvasElement.prototype.toBlob = (callback) => callback(jpegFile('prepared.jpg', 1002));
    await prepareAndCheck('FAIL');
  });

  it('blocks an explicit zero from a link and shows decoded dimensions even on a failed check', async () => {
    await render(
      <MemoryRouter initialEntries={['/tools/photo?preset=test&minKb=0&maxKb=10']}>
        <ImageToolPage variant="photo" />
      </MemoryRouter>,
    );
    stubSmallJpeg(349, 448);
    await choose(container.querySelector('input[type="file"]')!, jpegFile());
    expect(button('Prepare file')?.disabled).toBe(true);
    await setInputValue(container.querySelector('#spec-custom-photo-min-size-kb')!, '');
    await prepareAndCheck('FAIL');
    expect(container.textContent).toContain('Output: 350 \u00d7 450 px');
    expect(container.textContent).toContain('Prepared image: 349 \u00d7 448 px');
    expect(button('Download anyway')).toBeDefined();
  });

  it('rejects invalid dimensions before or after upload and accepts blank or positive dimensions', async () => {
    await render(<MemoryRouter><CustomSpecPage /></MemoryRouter>);
    const width = container.querySelector<HTMLInputElement>('#spec-custom-photo-width')!;
    const height = container.querySelector<HTMLInputElement>('#spec-custom-photo-height')!;
    await setInputValue(width, '0');
    await setInputValue(container.querySelector('#spec-custom-photo-max-size-kb')!, '10');
    await choose(container.querySelector('input[type="file"]')!, jpegFile());
    expect(width.getAttribute('aria-invalid')).toBe('true');
    expect(button('Prepare file')).toBeUndefined();
    expect(container.textContent).not.toContain('Output:');

    await setInputValue(width, '');
    expect(width.getAttribute('aria-invalid')).toBe('false');
    expect(container.textContent).toContain('Output: 360 × 450 px');
    stubSmallJpeg(360, 450);
    await prepareAndCheck('PASS');
    expect(container.textContent).toContain('Exact height');

    for (const input of [width, height]) {
      for (const value of ['0', '-1', '0.5']) {
        await setInputValue(input, value);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(button('Prepare file')).toBeUndefined();
        expect(button('Download')).toBeUndefined();
        expect(container.textContent).not.toContain('PASS');
      }
      await setInputValue(input, input === width ? '360' : '');
      expect(input.getAttribute('aria-invalid')).toBe('false');
    }
    await prepareAndCheck('PASS');
    expect(container.textContent).toContain('Exact width');
    await setInputValue(height, '450');
    await prepareAndCheck('PASS');
    expect(container.textContent).toContain('Dimensions');
  });
});

describe('mobile crop workspace', () => {
  it.each(['photo', 'signature', 'thumb', 'declaration'] as const)('keeps one live preview and the controls before the %s form', async variant => {
    const media = Object.assign(new EventTarget(), { matches: true });
    vi.stubGlobal('matchMedia', () => media);
    await render(<MemoryRouter><ImageToolPage variant={variant} /></MemoryRouter>);
    const picker = container.querySelector<HTMLInputElement>('input[type=file]')!;
    const width = container.querySelector<HTMLInputElement>('#spec-custom-' + variant + '-width')!;
    await setInputValue(width, '250');
    await choose(picker, jpegFile());
    const before = (a: Element, b: Element) =>
      expect(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const canvas = container.querySelector('canvas')!;
    const sliders = [...container.querySelectorAll<HTMLInputElement>('input[type=range]')];
    const names = ['Zoom', 'Rotation', 'Move left / right', 'Move up / down'];
    if (variant !== 'photo') names.push('Brightness', 'Contrast');
    expect(sliders.map(el => el.getAttribute('aria-label'))).toEqual(names);
    expect(sliders.every(el => !el.closest('details'))).toBe(true);
    expect(container.querySelectorAll('canvas')).toHaveLength(1);
    expect(canvas.width).toBe(250);
    before(picker, canvas);
    before(canvas, sliders[0]);
    before(sliders[sliders.length - 1], button('Reset edits')!);
    before(button('Reset edits')!, width);
    before(width, button('Prepare file')!);
    expect(container.querySelector<HTMLSelectElement>(`#spec-custom-${variant}-format`)?.value).toBe('JPEG');
    expect(container.querySelectorAll('input[id$="size-kb"]')).toHaveLength(2);
    const compare = container.querySelector('img')!.closest('details')!;
    expect(compare.open).toBe(false);
    await act(async () => compare.querySelector('summary')!.click());
    expect(compare.open).toBe(true);
    await setInputValue(sliders[0], '1.5');
    await act(async () => button('Reset edits')!.click());
    expect(sliders[0].value).toBe('1');
    expect(width.value).toBe('250');
    await setInputValue(width, '0');
    expect(container.textContent).toContain('Width and Height below');
    expect(container.querySelector('canvas')).toBeNull();
    expect(button('Prepare file')).toBeUndefined();
    await setInputValue(width, '250');
    const zoom = () => container.querySelector<HTMLInputElement>('input[aria-label=Zoom]')!;
    await setInputValue(zoom(), '1.25');
    media.matches = false;
    await act(async () => { media.dispatchEvent(new Event('change')); });
    before(width, picker);
    expect(container.querySelector('img')!.closest('details')).toBeNull();
    expect(zoom().value).toBe('1.25');
    expect(container.querySelector('canvas')!.width).toBe(250);
    await act(async () => button('Remove image')!.click());
    expect(container.querySelector('canvas')).toBeNull();
  });
});

describe('prepare, stale results, reset and remove', () => {
  it('prepared download clears when settings change afterwards', async () => {
    await render(<ImageTool spec={photoSpec()} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile());
    await act(async () => { button('Prepare file')!.click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(button('Download')).toBeTruthy();
    const zoom = container.querySelector('input[aria-label="Zoom"]') as HTMLInputElement;
    await setInputValue(zoom, '1.5');
    expect(button('Download')).toBeUndefined();
  });

  it('reset edits and remove image return to a clean state', async () => {
    await render(<ImageTool spec={photoSpec()} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile());
    expect(container.textContent).toContain('After (crop preview)');
    await act(async () => { button('Remove image')!.click(); });
    expect(container.textContent).not.toContain('After (crop preview)');
    expect(container.textContent).toContain('Drop your photo here');
    // Choosing again after removal works (retry path).
    const input2 = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input2, jpegFile());
    expect(container.textContent).toContain('After (crop preview)');
    await act(async () => { button('Reset edits')!.click(); });
    const zoom = container.querySelector('input[aria-label="Zoom"]') as HTMLInputElement;
    expect(zoom.value).toBe('1');
  });
});

describe('invalid, unsupported and oversized files', () => {
  it('PDF, unknown and oversized files get plain-English errors; same file can be retried', async () => {
    await render(<ImageTool spec={photoSpec()} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const pdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], 'doc.pdf', { type: 'application/pdf' });
    await choose(input, pdf);
    expect(container.textContent).toContain('This file cannot be used');
    expect(container.textContent).toContain('is a PDF');
    // Input value was reset, so the same selection fires again.
    expect(input.value).toBe('');
    await choose(input, new File(['not an image'], 'x.jpg', { type: 'image/jpeg' }));
    expect(container.textContent).toContain('could not open your file as an image');
    const big = jpegFile('big.jpg', 26 * 1024 * 1024);
    await choose(input, big);
    expect(container.textContent).toContain('too large');
    // A valid file afterwards recovers.
    await choose(input, jpegFile());
    expect(container.textContent).toContain('After (crop preview)');
    expect(container.textContent).not.toContain('This file cannot be used');
  });
});

describe('crop/resize geometry and encode boundaries', () => {
  it('output dimensions are exact and aspect is never silently stretched', () => {
    const plan = computeRenderPlan(800, 1000, {
      targetWidth: 350, targetHeight: 450, cropAspect: 350 / 450,
      transform: DEFAULT_TRANSFORM, flattenWhite: false,
    });
    expect(plan.outW).toBe(350);
    expect(plan.outH).toBe(450);
    expect(plan.cropW / plan.cropH).toBeCloseTo(350 / 450, 10);
    const zoomed = computeRenderPlan(800, 1000, {
      targetWidth: 350, targetHeight: 450, cropAspect: 350 / 450,
      transform: { ...DEFAULT_TRANSFORM, zoom: 2 }, flattenWhite: false,
    });
    expect(zoomed.cropW).toBeCloseTo(plan.cropW / 2, 10);
    expect(zoomed.outW).toBe(350);
  });

  it('JPEG encode respects byte boundaries and never pads to a minimum', async () => {
    const encode = async (_type: string, quality = 0.9) =>
      new Blob([new Uint8Array(Math.round(100_000 * quality))]);
    const within = await encodeToRangeWith(encode, 'JPEG', 10_000, 50_000);
    expect(within.withinRange).toBe(true);
    expect(within.blob.size).toBeLessThanOrEqual(50_000);
    expect(within.blob.size).toBeGreaterThanOrEqual(10_000);
    const belowMin = await encodeToRangeWith(encode, 'JPEG', 99_000, null);
    expect(belowMin.withinRange).toBe(false);
    expect(belowMin.note).toContain('never padded');
    // Minimum-only retry at highest quality can reach a reachable minimum.
    const reached = await encodeToRangeWith(encode, 'JPEG', 95_000, null);
    expect(reached.withinRange).toBe(true);
    expect(reached.quality).toBe(0.98);
  });
});


describe('slider label association (Task 3 follow-up)', () => {
  it('every slider label htmlFor exactly matches its input id', async () => {
    await render(<ImageTool spec={photoSpec()} variant="signature" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('sign.jpg'));
    for (const name of ['Zoom', 'Rotation', 'Move left / right', 'Move up / down', 'Brightness', 'Contrast']) {
      const slider = container.querySelector(`input[aria-label="${name}"]`) as HTMLInputElement;
      expect(slider, name).toBeTruthy();
      expect(slider.id, name).not.toBe('');
      const label = container.querySelector(`label[for="${slider.id}"]`);
      expect(label, `${name} label for=${slider.id}`).toBeTruthy();
      expect(label!.textContent).toContain(name.split(':')[0]);
    }
    // No dangling labels anywhere in the tool.
    for (const label of container.querySelectorAll('label[for]')) {
      const target = document.getElementById(label.getAttribute('for')!);
      expect(target, `label for=${label.getAttribute('for')}`).toBeTruthy();
    }
  });
});

describe('preview and export use identical crop geometry', () => {
  it('preview canvas and prepared output share dimensions and paint operations', async () => {
    const spec = { ...blankSpec('custom-signature', 'SIGNATURE', 'Signature', 280, 120), minSizeBytes: null, maxSizeBytes: null };
    await render(<ImageTool spec={spec} variant="signature" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('sign.jpg'));
    await setInputValue(container.querySelector('input[aria-label="Zoom"]') as HTMLInputElement, '1.5');
    await setInputValue(container.querySelector('input[aria-label="Rotation"]') as HTMLInputElement, '10');
    await setInputValue(container.querySelector('input[aria-label="Move left / right"]') as HTMLInputElement, '20');
    await setInputValue(container.querySelector('input[aria-label="Brightness"]') as HTMLInputElement, '15');

    const preview = container.querySelector('canvas') as HTMLCanvasElement;
    expect(preview.width).toBe(280);
    expect(preview.height).toBe(120);
    // The preview effect renders the crop on a temporary canvas with the
    // same painter, then copies it to the visible preview canvas. The
    // most recent temporary canvas is the final preview render.
    const canvases = (globalThis as { __canvases?: Array<HTMLCanvasElement & { __ops?: unknown[][] }> }).__canvases!;
    const previewRender = [...canvases].reverse().find((c) => c !== preview && (c.__ops?.length ?? 0) >= 8)!;
    expect(previewRender.width).toBe(280);
    expect(previewRender.height).toBe(120);
    const lastPreviewPaint = previewRender.__ops!.slice(-8);

    (globalThis as { __exports?: unknown[] }).__exports = [];
    await act(async () => { button('Prepare file')!.click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    const exports_ = (globalThis as { __exports?: Array<{ width: number; height: number; ops: unknown[][] }> }).__exports!;
    expect(exports_.length).toBeGreaterThan(0);
    const exported = exports_[exports_.length - 1];
    expect(exported.width).toBe(preview.width);
    expect(exported.height).toBe(preview.height);
    expect(exported.ops).toEqual(lastPreviewPaint);
    expect(button('Download')).toBeTruthy();
  });
});

describe('live-QA fixes (2026-12-12)', () => {
  it('warns in one line when the prepared file is larger than the original', async () => {
    await render(<ImageTool spec={photoSpec()} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('small.jpg', 20_000));
    await act(async () => { button('Prepare file')!.click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(container.textContent).toContain('This file is larger than your original');
  });

  it('Custom Image Resizer shows the same larger-file line (live-QA fix 2026-12-12)', async () => {
    await render(
      <MemoryRouter>
        <CustomSpecPage />
      </MemoryRouter>,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('small.jpg', 5_000));
    await act(async () => { button('Prepare file')!.click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(button('Download')).toBeTruthy();
    expect(container.textContent).toContain('This file is larger than your original');
  });

  it('shows no larger-file line when the output shrank', async () => {
    await render(<ImageTool spec={photoSpec()} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('big.jpg', 500_000));
    await act(async () => { button('Prepare file')!.click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
    expect(button('Download')).toBeTruthy();
    expect(container.textContent).not.toContain('larger than your original');
  });

  it('resizer pages show dimension controls once (requirements form only)', async () => {
    await render(
      <MemoryRouter>
        <ImageToolPage variant="photo" />
      </MemoryRouter>,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile());
    expect(container.textContent).toContain('Width (px)');
    expect(container.textContent).not.toContain('Output width (px)');
    expect(container.textContent).not.toContain('Output height (px)');
  });

  it('custom size page has one H1 with the plain tool name', async () => {
    await render(
      <MemoryRouter>
        <CustomSpecPage />
      </MemoryRouter>,
    );
    const h1s = [...container.querySelectorAll('h1')];
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe('Custom Image Resizer');
  });
});

describe('audit batch A1 regressions (FUNC-001/002/011, MOB-004)', () => {
  async function settle(ms = 30) {
    await act(async () => { await new Promise((r) => setTimeout(r, ms)); });
  }

  function stubDeferredImages() {
    const instances: Array<{ onload: (() => void) | null; onerror: (() => void) | null }> = [];
    class DeferredImage {
      naturalWidth = 800;
      naturalHeight = 1000;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        instances.push(this);
      }
    }
    vi.stubGlobal('Image', DeferredImage);
    return instances;
  }

  function stubDeferredEncode() {
    const pending: Array<(blob: Blob | null) => void> = [];
    HTMLCanvasElement.prototype.toBlob = function toBlob(callback: (blob: Blob | null) => void) {
      pending.push(callback);
    } as never;
    return pending;
  }

  async function flushEncode(pending: Array<(blob: Blob | null) => void>) {
    for (let i = 0; i < 30 && pending.length > 0; i++) {
      const callback = pending.shift()!;
      await act(async () => {
        callback(new Blob([new Uint8Array(50_000)], { type: 'image/jpeg' }));
        await new Promise((r) => setTimeout(r, 0));
      });
    }
    await settle();
  }

  function PreparedProbe() {
    const toolkit = useToolkit();
    return <p>{`prepared-keys:${Object.keys(toolkit.prepared).join(',')}`}</p>;
  }

  it('FUNC-001: a slow first file cannot overwrite the second choice', async () => {
    const images = stubDeferredImages();
    await render(<ImageTool spec={photoSpec()} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('first-slow.jpg'));
    await choose(input, jpegFile('second-fast.jpg'));
    expect(images).toHaveLength(2);
    // Second choice finishes first and is selected.
    await act(async () => { images[1].onload?.(); });
    await settle();
    expect(container.textContent).toContain('Selected: second-fast.jpg');
    // The stale first load finishing later must not flip the selection.
    await act(async () => { images[0].onload?.(); });
    await settle();
    expect(container.textContent).toContain('Selected: second-fast.jpg');
    expect(container.textContent).not.toContain('first-slow.jpg');
  });

  it('FUNC-001: a late error from a superseded file is ignored', async () => {
    const images = stubDeferredImages();
    await render(<ImageTool spec={photoSpec()} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('bad-slow.jpg'));
    await choose(input, jpegFile('good-fast.jpg'));
    await act(async () => { images[1].onload?.(); });
    await settle();
    expect(container.textContent).toContain('Selected: good-fast.jpg');
    await act(async () => { images[0].onerror?.(); });
    await settle();
    expect(container.textContent).toContain('Selected: good-fast.jpg');
    expect(container.textContent).not.toContain('This file cannot be used');
  });

  it('ignores a late prepare for the previous signature exam, including the prepared slot', async () => {
    await render(<MemoryRouter><ImageToolPage variant="signature" /><PreparedProbe /></MemoryRouter>);
    await act(async () => { await vi.dynamicImportSettled(); });
    await selectOption('#signature-exam', 'jee-main-2027-session-1');
    await choose(container.querySelector('input[type="file"]')!, jpegFile());
    const pending = stubDeferredEncode();
    await act(async () => { button('Prepare file')!.click(); });
    expect(pending.length).toBeGreaterThan(0);
    await selectOption('#signature-exam', 'ibps-po-crp-xvi');
    await flushEncode(pending);
    expect(button('Download')).toBeUndefined();
    expect(container.textContent).not.toContain('prepared-keys:custom-signature');
    expect(container.textContent).toContain('140 × 60 px preferred');
  });

  it('keeps a standalone editor PASS outside the notice range out of global prepared files', async () => {
    await render(<MemoryRouter><ImageToolPage variant="signature" /><PreparedProbe /></MemoryRouter>);
    await act(async () => { await vi.dynamicImportSettled(); });
    await selectOption('#signature-exam', 'jee-main-2027-session-1');
    await setInputValue(container.querySelector('#spec-custom-signature-min-size-kb')!, '2');
    await choose(container.querySelector('input[type="file"]')!, jpegFile());
    stubSmallJpeg(280, 120);
    await prepareAndCheck('PASS');
    expect(button('Download anyway')).toBeTruthy();
    expect(container.textContent).not.toContain('prepared-keys:custom-signature');
  });

  it.each(['unmount', 'replacement'] as const)('discards pending work on %s before a new image decodes', async reason => {
    await render(<><ImageTool spec={photoSpec()} variant="photo" registerKey="photo-slot" /><PreparedProbe /></>);
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    await choose(input, jpegFile());
    const pending = stubDeferredEncode();
    await act(async () => { button('Prepare file')!.click(); });
    expect(pending.length).toBeGreaterThan(0);
    const images = stubDeferredImages();
    if (reason === 'unmount') await render(<PreparedProbe />);
    else await choose(input, jpegFile('pending.jpg'));
    vi.mocked(URL.createObjectURL).mockClear();
    await flushEncode(pending);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(button('Download')).toBeUndefined();
    expect(container.textContent).not.toContain('prepared-keys:photo-slot');
    if (reason === 'replacement') {
      await act(async () => { images[0].onerror?.(); });
      expect(container.textContent).toContain('This file cannot be used');
      expect(button('Prepare file')).toBeUndefined();
    }
  });

  it('clears a registered result on reset and removal even at the default zoom', async () => {
    await render(<><ImageTool spec={photoSpec()} variant="photo" registerKey="photo-slot" /><PreparedProbe /></>);
    await choose(container.querySelector('input[type="file"]')!, jpegFile());
    stubSmallJpeg(350, 450);
    HTMLCanvasElement.prototype.toBlob = cb => cb(jpegFile('prepared.jpg', 50000));
    for (const action of ['Reset edits', 'Remove image']) {
      await prepareAndCheck('PASS');
      expect(container.textContent).toContain('prepared-keys:photo-slot');
      await act(async () => { button(action)!.click(); });
      expect(button('Download')).toBeUndefined();
      expect(container.textContent).not.toContain('prepared-keys:photo-slot');
    }
  });

  it('FUNC-002: editing zoom during Prepare discards the stale result', async () => {
    await render(
      <>
        <ImageTool spec={photoSpec()} variant="photo" registerKey="photo-slot" />
        <PreparedProbe />
      </>,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile());
    const pending = stubDeferredEncode();
    await act(async () => { button('Prepare file')!.click(); });
    expect(pending.length).toBeGreaterThan(0);
    // Edit while the encode is still in flight.
    await setInputValue(container.querySelector('input[aria-label="Zoom"]') as HTMLInputElement, '1.5');
    await flushEncode(pending);
    // No Download for the old settings, and nothing registered for ZIP.
    expect(button('Download')).toBeUndefined();
    expect(container.textContent).not.toContain('prepared-keys:photo-slot');
    // Preparing again at the current settings works normally.
    await act(async () => { button('Prepare file')!.click(); });
    await flushEncode(pending);
    expect(button('Download')).toBeTruthy();
    expect(container.textContent).toContain('prepared-keys:photo-slot');
  });

  it('FUNC-002: choosing a new file during Prepare discards the stale result', async () => {
    await render(
      <>
        <ImageTool spec={photoSpec()} variant="photo" registerKey="photo-slot" />
        <PreparedProbe />
      </>,
    );
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('first.jpg'));
    const pending = stubDeferredEncode();
    await act(async () => { button('Prepare file')!.click(); });
    expect(pending.length).toBeGreaterThan(0);
    await choose(input, jpegFile('second.jpg'));
    expect(container.textContent).toContain('Selected: second.jpg');
    await flushEncode(pending);
    expect(button('Download')).toBeUndefined();
    expect(container.textContent).not.toContain('prepared-keys:photo-slot');
    expect(container.textContent).toContain('Selected: second.jpg');
  });

  it('FUNC-011: JPEG output paints a white background; PNG keeps transparency', async () => {
    await render(<ImageTool spec={photoSpec()} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('transparent.png'));
    (globalThis as { __exports?: unknown[] }).__exports = [];
    await act(async () => { button('Prepare file')!.click(); });
    await settle();
    const exports_ = (globalThis as { __exports?: Array<{ ops: unknown[][] }> }).__exports!;
    expect(exports_.length).toBeGreaterThan(0);
    // Background is painted first, over the whole output, in white.
    expect(exports_[exports_.length - 1].ops[0]).toEqual(['fillRect', 0, 0, 350, 450]);
    const canvases = (globalThis as {
      __canvases?: Array<HTMLCanvasElement & { __ops?: unknown[][]; __ctx?: { fillStyle: string } }>;
    }).__canvases!;
    const painted = [...canvases].reverse().find((c) => c.__ops?.some((op) => op[0] === 'fillRect'));
    expect(painted?.__ctx?.fillStyle).toBe('#ffffff');
    expect(button('Download')).toBeTruthy();

    // Same photo with PNG output: no background paint.
    const current = root;
    root = undefined;
    if (current) await act(async () => current.unmount());
    await render(<ImageTool spec={photoSpec({ outputFormat: 'PNG' })} variant="photo" />);
    const input2 = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input2, jpegFile('transparent.png'));
    (globalThis as { __exports?: unknown[] }).__exports = [];
    await act(async () => { button('Prepare file')!.click(); });
    await settle();
    const pngExports = (globalThis as { __exports?: Array<{ ops: unknown[][] }> }).__exports!;
    expect(pngExports.length).toBeGreaterThan(0);
    expect(pngExports[pngExports.length - 1].ops.some((op) => op[0] === 'fillRect')).toBe(false);
    expect(button('Download')).toBeTruthy();
  });

  it('FUNC-011: JPEG flattens even when the white-background toggle is off', async () => {
    await render(<ImageTool spec={photoSpec()} variant="signature" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile('sign.png'));
    const toggle = container.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    await act(async () => { toggle.click(); });
    expect(toggle.checked).toBe(false);
    (globalThis as { __exports?: unknown[] }).__exports = [];
    await act(async () => { button('Prepare file')!.click(); });
    await settle();
    const exports_ = (globalThis as { __exports?: Array<{ ops: unknown[][] }> }).__exports!;
    expect(exports_[exports_.length - 1].ops[0]).toEqual(['fillRect', 0, 0, 350, 450]);
  });

  it('MOB-004: one action per operation and expandable checks', async () => {
    stubSmallJpeg(350, 450);
    await render(<ImageTool spec={photoSpec({ minSizeBytes: 2_000 })} variant="photo" />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    await choose(input, jpegFile());
    await prepareAndCheck('PASS');
    expect(button('Download')).toBeTruthy();

    for (const text of ['Prepare file', 'Download']) {
      const matches = [...container.querySelectorAll('button')]
        .filter((b) => b.textContent?.includes(text)) as HTMLButtonElement[];
      expect(matches, text).toHaveLength(1);
      const accessible = matches.filter(
        (b) => b.tabIndex !== -1 && !b.closest('[aria-hidden="true"]'),
      );
      expect(accessible, `${text} accessible`).toHaveLength(1);
    }
    const summary = [...container.querySelectorAll('summary')].find(el => el.textContent?.includes('File check results'))!;
    const details = summary.closest('details')!;
    expect(details.open).toBe(false);
    expect(summary.textContent).toContain('PASS');
    await act(async () => summary.click());
    expect(details.open).toBe(true);
    await act(async () => summary.click());
    expect(details.open).toBe(false);
  });
});
