import { describe, expect, it } from 'vitest';
import { DEFAULT_TRANSFORM } from './cropMath';
import {
  buildImageWorkerRequest,
  workerSupportFromEnv,
  type WorkerCapabilityEnv,
} from './imageWorkerProtocol';

/**
 * Tests for the worker protocol's pure parts: request shaping and the
 * fallback-selection logic. No canvas or real Worker is involved — the
 * bitmap is an opaque stand-in, exactly as the shaping code treats it.
 */

const fakeBitmap = { width: 800, height: 1000, close: () => undefined } as unknown as ImageBitmap;

const render = {
  targetWidth: 350,
  targetHeight: 450,
  cropAspect: 350 / 450,
  transform: DEFAULT_TRANSFORM,
  flattenWhite: false,
};

describe('buildImageWorkerRequest', () => {
  it('carries id, bitmap, source dimensions, render params and spec through unchanged', () => {
    const req = buildImageWorkerRequest(7, fakeBitmap, 800, 1000, render, 'JPEG', 10240, 51200);
    expect(req.id).toBe(7);
    expect(req.bitmap).toBe(fakeBitmap);
    expect(req.sourceWidth).toBe(800);
    expect(req.sourceHeight).toBe(1000);
    expect(req.render).toBe(render);
    expect(req.format).toBe('JPEG');
    expect(req.minBytes).toBe(10240);
    expect(req.maxBytes).toBe(51200);
  });

  it('normalises undefined byte bounds to null', () => {
    const req = buildImageWorkerRequest(1, fakeBitmap, 100, 100, render, 'PNG', undefined, undefined);
    expect(req.minBytes).toBeNull();
    expect(req.maxBytes).toBeNull();
  });

  it('keeps an explicit null bound as null and a set bound as-is', () => {
    const req = buildImageWorkerRequest(2, fakeBitmap, 100, 100, render, 'JPEG', null, 20480);
    expect(req.minBytes).toBeNull();
    expect(req.maxBytes).toBe(20480);
  });
});

describe('workerSupportFromEnv', () => {
  const all: WorkerCapabilityEnv = {
    hasWorker: true,
    hasOffscreenCanvas: true,
    hasOffscreenConvertToBlob: true,
    hasCreateImageBitmap: true,
  };

  it('selects the worker only when every capability is present', () => {
    expect(workerSupportFromEnv(all)).toBe(true);
  });

  it('falls back when Worker is unavailable', () => {
    expect(workerSupportFromEnv({ ...all, hasWorker: false })).toBe(false);
  });

  it('falls back when OffscreenCanvas is unavailable (older / iOS Safari limits)', () => {
    expect(workerSupportFromEnv({ ...all, hasOffscreenCanvas: false })).toBe(false);
  });

  it('falls back when OffscreenCanvas exists but convertToBlob does not', () => {
    expect(workerSupportFromEnv({ ...all, hasOffscreenConvertToBlob: false })).toBe(false);
  });

  it('falls back when createImageBitmap is unavailable', () => {
    expect(workerSupportFromEnv({ ...all, hasCreateImageBitmap: false })).toBe(false);
  });

  it('falls back when nothing is available (e.g. Node test environment)', () => {
    expect(
      workerSupportFromEnv({
        hasWorker: false,
        hasOffscreenCanvas: false,
        hasOffscreenConvertToBlob: false,
        hasCreateImageBitmap: false,
      }),
    ).toBe(false);
  });
});
