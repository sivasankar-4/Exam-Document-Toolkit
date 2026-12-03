/**
 * Shared painting step for the crop render, used with both a regular
 * CanvasRenderingContext2D (main thread) and an
 * OffscreenCanvasRenderingContext2D (Web Worker). Keeping one
 * implementation guarantees the worker output matches the fallback
 * output pixel-for-pixel in geometry, flattening and filter application.
 */
import { computeRenderPlan, type RenderOptions, type RenderPlan } from './cropMath';

/** The subset of the 2D context API the painter needs (satisfied by both context flavours). */
export interface PaintContext {
  fillStyle: string | CanvasGradient | CanvasPattern;
  filter: string;
  fillRect(x: number, y: number, w: number, h: number): void;
  save(): void;
  restore(): void;
  translate(x: number, y: number): void;
  scale(x: number, y: number): void;
  rotate(angle: number): void;
  drawImage(image: CanvasImageSource, dx: number, dy: number): void;
}

/**
 * Paint the cropped region of `source` onto `ctx`, whose canvas must
 * already be sized to the plan's output dimensions. Returns the plan so
 * callers can report exact output dimensions.
 */
export function paintCropped(
  ctx: PaintContext,
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  opts: RenderOptions,
): RenderPlan {
  const plan = computeRenderPlan(sourceWidth, sourceHeight, opts);
  const { outW, outH, cropW, cropH } = plan;

  if (opts.flattenWhite) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outW, outH);
  }

  const filters: string[] = [];
  if (opts.brightness) filters.push(`brightness(${1 + opts.brightness / 100})`);
  if (opts.contrast) filters.push(`contrast(${1 + opts.contrast / 100})`);
  if (filters.length) ctx.filter = filters.join(' ');

  ctx.save();
  // Map the crop rectangle (centred, plus offsets) onto the output canvas.
  ctx.translate(outW / 2, outH / 2);
  ctx.scale(outW / cropW, outH / cropH);
  ctx.translate(-opts.transform.offsetX, -opts.transform.offsetY);
  ctx.rotate((opts.transform.rotationDeg * Math.PI) / 180);
  ctx.drawImage(source, -sourceWidth / 2, -sourceHeight / 2);
  ctx.restore();
  ctx.filter = 'none';
  return plan;
}
