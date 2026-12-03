/**
 * Pure crop/render mathematics shared by the main-thread renderer
 * (image.ts) and the Web Worker renderer (imageWorker.ts).
 *
 * This module is deliberately free of DOM/Canvas dependencies so both
 * execution contexts compute *identical* crop geometry from the same
 * inputs — the worker must never produce a differently-cropped file
 * than the main-thread fallback would.
 */

export interface CropTransform {
  /** Zoom factor, 1 = cover the crop frame. */
  zoom: number;
  /** Horizontal offset in source pixels (applied after rotation, pre-scale). */
  offsetX: number;
  /** Vertical offset in source pixels. */
  offsetY: number;
  /** Rotation in degrees (-180..180). Applied around the image centre. */
  rotationDeg: number;
}

export const DEFAULT_TRANSFORM: CropTransform = { zoom: 1, offsetX: 0, offsetY: 0, rotationDeg: 0 };

export interface RenderOptions {
  /** Target output width in px. Height follows cropAspect unless targetHeight is set. */
  targetWidth: number;
  targetHeight?: number;
  /** Crop aspect ratio (width / height). Defaults to targetWidth/targetHeight or the image aspect. */
  cropAspect?: number;
  transform: CropTransform;
  /** Flatten transparency / background onto white (signature, thumb, declaration). */
  flattenWhite: boolean;
  /** Optional brightness/contrast adjustment, -100..100 each. */
  brightness?: number;
  contrast?: number;
}

export interface RenderPlan {
  /** Effective crop aspect ratio (width / height) used for the render. */
  aspect: number;
  /** Exact output width in px. */
  outW: number;
  /** Exact output height in px. */
  outH: number;
  /** Crop region width in rotated-source pixels (after zoom). */
  cropW: number;
  /** Crop region height in rotated-source pixels (after zoom). */
  cropH: number;
}

export function rotatedBounds(w: number, h: number, deg: number): { w: number; h: number } {
  const rad = (Math.abs(deg) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return { w: w * cos + h * sin, h: w * sin + h * cos };
}

/**
 * Compute the output size and crop region for a render. This is the exact
 * geometry the original main-thread `renderCropped` used inline; it now
 * lives here so the worker path cannot drift from it.
 */
export function computeRenderPlan(sourceWidth: number, sourceHeight: number, opts: RenderOptions): RenderPlan {
  const aspect =
    opts.cropAspect ??
    (opts.targetHeight ? opts.targetWidth / opts.targetHeight : sourceWidth / sourceHeight);
  const outW = Math.max(1, Math.round(opts.targetWidth));
  const outH = Math.max(1, Math.round(opts.targetHeight ?? opts.targetWidth / aspect));

  // Work in rotated-image space.
  const bounds = rotatedBounds(sourceWidth, sourceHeight, opts.transform.rotationDeg);
  // Largest crop of the requested aspect that fits the rotated image at zoom = 1.
  let cropW = bounds.w;
  let cropH = cropW / aspect;
  if (cropH > bounds.h) {
    cropH = bounds.h;
    cropW = cropH * aspect;
  }
  cropW /= opts.transform.zoom;
  cropH /= opts.transform.zoom;

  return { aspect, outW, outH, cropW, cropH };
}
