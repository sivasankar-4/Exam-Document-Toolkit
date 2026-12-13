/**
 * Client-side image processing (blueprint §3C–F).
 * Everything runs on the user's device. Original files are never
 * uploaded anywhere.
 *
 * Execution paths: `processImage` renders + encodes in a Web Worker on
 * an OffscreenCanvas when the browser supports it (see workerClient.ts),
 * and automatically falls back to the main-thread implementation below
 * when it does not, or if a worker request fails. Both paths share the
 * same crop math (cropMath.ts), painter (renderCore.ts) and byte-range
 * encoder (encodeRange.ts), so outputs do not change between paths.
 */
import { computeRenderPlan, type RenderOptions } from './cropMath';
import { paintCropped } from './renderCore';
import { encodeToRangeWith, type EncodeResult } from './encodeRange';
import { isWorkerProcessingSupported, processImageInWorker } from './workerClient';

export type { CropTransform, RenderOptions } from './cropMath';
export { DEFAULT_TRANSFORM } from './cropMath';
export type { EncodeResult } from './encodeRange';

export async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('The image could not be decoded. It may be corrupted or an unsupported format.'));
      img.src = url;
    });
    return img;
  } finally {
    // The image keeps its decoded bitmap; the object URL can be released.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Render the cropped region of `img` to a canvas at the exact target size.
 * The crop frame has aspect `cropAspect`; zoom/offset select the region.
 */
export function renderCropped(img: HTMLImageElement, opts: RenderOptions): HTMLCanvasElement {
  const plan = computeRenderPlan(img.naturalWidth, img.naturalHeight, opts);
  const canvas = document.createElement('canvas');
  canvas.width = plan.outW;
  canvas.height = plan.outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  paintCropped(ctx, img, img.naturalWidth, img.naturalHeight, opts);
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Encoding failed in this browser.'))),
      type,
      quality,
    );
  });
}

/**
 * Encode a canvas as JPEG, searching quality so the result lands inside
 * [minBytes, maxBytes] when possible. PNG is encoded once (lossless).
 * Files are never padded to fake a minimum size.
 */
export async function encodeToRange(
  canvas: HTMLCanvasElement,
  format: 'JPEG' | 'PNG',
  minBytes: number | null,
  maxBytes: number | null,
): Promise<EncodeResult> {
  return encodeToRangeWith((type, quality) => canvasToBlob(canvas, type, quality), format, minBytes, maxBytes);
}

export interface ProcessImageResult extends EncodeResult {
  /** Exact output width in px. */
  width: number;
  /** Exact output height in px. */
  height: number;
  /** True when the worker path produced the result, false for the main-thread fallback. */
  viaWorker: boolean;
}

/**
 * Full prepare pipeline: crop-render `img` at the target size and encode
 * it into the required byte range. Uses the Web Worker path when
 * available; any worker failure falls back to the main-thread path for
 * that request, with identical outputs.
 */
export async function processImage(
  img: HTMLImageElement,
  render: RenderOptions,
  format: 'JPEG' | 'PNG',
  minBytes: number | null,
  maxBytes: number | null,
): Promise<ProcessImageResult> {
  // JPEG cannot store transparency: without a painted background the
  // canvas encoder composites transparent pixels onto black. Always
  // flatten onto white for JPEG, whatever the variant or toggle says
  // (FUNC-011). PNG keeps transparency and the caller's choice.
  const effectiveRender =
    format === 'JPEG' && !render.flattenWhite ? { ...render, flattenWhite: true } : render;
  if (isWorkerProcessingSupported()) {
    try {
      const result = await processImageInWorker(img, effectiveRender, format, minBytes, maxBytes);
      return { ...result, viaWorker: true };
    } catch {
      // Fall through to the main-thread implementation below.
    }
  }
  const canvas = renderCropped(img, effectiveRender);
  const encoded = await encodeToRange(canvas, format, minBytes, maxBytes);
  return { ...encoded, width: canvas.width, height: canvas.height, viaWorker: false };
}

/** Trigger a browser download for a blob. The caller owns revoking nothing — handled here. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'document';
}
