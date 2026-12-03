/**
 * Message protocol between the main thread and the image Web Worker,
 * plus the capability detection that decides which path runs.
 *
 * Everything in this module is pure (no DOM access except through the
 * explicitly-passed environment snapshot), so message shaping and the
 * fallback-selection logic are unit-testable in Node.
 */
import type { RenderOptions } from './cropMath';

export type WorkerOutputFormat = 'JPEG' | 'PNG';

/** Request posted to the worker. `bitmap` must be transferred, not copied. */
export interface ImageWorkerRequest {
  id: number;
  bitmap: ImageBitmap;
  sourceWidth: number;
  sourceHeight: number;
  render: RenderOptions;
  format: WorkerOutputFormat;
  minBytes: number | null;
  maxBytes: number | null;
}

export interface ImageWorkerSuccess {
  id: number;
  ok: true;
  blob: Blob;
  /** Exact output dimensions of the encoded image. */
  width: number;
  height: number;
  /** Encoded size in bytes (=== blob.size, carried explicitly for the caller's report). */
  byteSize: number;
  quality: number | null;
  withinRange: boolean;
  note: string;
}

export interface ImageWorkerFailure {
  id: number;
  ok: false;
  error: string;
}

export type ImageWorkerResponse = ImageWorkerSuccess | ImageWorkerFailure;

/** Shape a worker request from processing parameters. Pure: no DOM access. */
export function buildImageWorkerRequest(
  id: number,
  bitmap: ImageBitmap,
  sourceWidth: number,
  sourceHeight: number,
  render: RenderOptions,
  format: WorkerOutputFormat,
  minBytes: number | null | undefined,
  maxBytes: number | null | undefined,
): ImageWorkerRequest {
  return {
    id,
    bitmap,
    sourceWidth,
    sourceHeight,
    render,
    format,
    minBytes: minBytes ?? null,
    maxBytes: maxBytes ?? null,
  };
}

/**
 * Capability snapshot used for fallback selection. The worker path needs
 * all four: a Worker constructor, OffscreenCanvas, its convertToBlob
 * encoder, and createImageBitmap (to obtain a transferable source).
 */
export interface WorkerCapabilityEnv {
  hasWorker: boolean;
  hasOffscreenCanvas: boolean;
  hasOffscreenConvertToBlob: boolean;
  hasCreateImageBitmap: boolean;
}

/**
 * True only when every capability the worker path relies on is present.
 * Anything missing (older browsers, iOS Safari limits) selects the
 * main-thread implementation instead — never a degraded worker path.
 */
export function workerSupportFromEnv(env: WorkerCapabilityEnv): boolean {
  return env.hasWorker && env.hasOffscreenCanvas && env.hasOffscreenConvertToBlob && env.hasCreateImageBitmap;
}

/** Snapshot the current browser's capabilities. */
export function currentWorkerCapabilityEnv(): WorkerCapabilityEnv {
  const offscreen = typeof OffscreenCanvas !== 'undefined' ? OffscreenCanvas : undefined;
  return {
    hasWorker: typeof Worker !== 'undefined',
    hasOffscreenCanvas: offscreen !== undefined,
    hasOffscreenConvertToBlob:
      offscreen !== undefined && typeof offscreen.prototype.convertToBlob === 'function',
    hasCreateImageBitmap: typeof createImageBitmap === 'function',
  };
}
