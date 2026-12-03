import { describe, expect, it } from 'vitest';
import { computeRenderPlan, rotatedBounds, DEFAULT_TRANSFORM } from './cropMath';

/**
 * The crop geometry is shared by the main-thread renderer and the Web
 * Worker, so both paths crop identically. These tests pin the geometry
 * that the original inline renderCropped implementation produced.
 */
describe('rotatedBounds', () => {
  it('is the identity at 0 degrees', () => {
    expect(rotatedBounds(800, 600, 0)).toEqual({ w: 800, h: 600 });
  });

  it('swaps width and height at 90 degrees', () => {
    const b = rotatedBounds(800, 600, 90);
    expect(b.w).toBeCloseTo(600);
    expect(b.h).toBeCloseTo(800);
  });

  it('uses the absolute angle', () => {
    expect(rotatedBounds(800, 600, -90)).toEqual(rotatedBounds(800, 600, 90));
  });
});

describe('computeRenderPlan', () => {
  it('uses targetWidth/targetHeight aspect when no cropAspect is given', () => {
    const plan = computeRenderPlan(800, 1000, {
      targetWidth: 350,
      targetHeight: 450,
      transform: DEFAULT_TRANSFORM,
      flattenWhite: false,
    });
    expect(plan.outW).toBe(350);
    expect(plan.outH).toBe(450);
    expect(plan.aspect).toBeCloseTo(350 / 450);
  });

  it('prefers an explicit cropAspect over target dimensions for aspect', () => {
    const plan = computeRenderPlan(800, 1000, {
      targetWidth: 400,
      targetHeight: 400,
      cropAspect: 2,
      transform: DEFAULT_TRANSFORM,
      flattenWhite: false,
    });
    expect(plan.aspect).toBe(2);
    expect(plan.outW).toBe(400);
    expect(plan.outH).toBe(400);
  });

  it('derives height from the source aspect when no targetHeight or cropAspect is set', () => {
    const plan = computeRenderPlan(800, 1000, {
      targetWidth: 400,
      transform: DEFAULT_TRANSFORM,
      flattenWhite: false,
    });
    expect(plan.aspect).toBeCloseTo(0.8);
    expect(plan.outH).toBe(500);
  });

  it('fits the largest crop of the requested aspect inside the source at zoom 1', () => {
    // Source 800x1000, square aspect: width-limited crop (800x800 fits).
    const plan = computeRenderPlan(800, 1000, {
      targetWidth: 400,
      targetHeight: 400,
      transform: DEFAULT_TRANSFORM,
      flattenWhite: false,
    });
    expect(plan.cropW).toBeCloseTo(800);
    expect(plan.cropH).toBeCloseTo(800);
  });

  it('clamps the crop to the source height when the aspect demands more', () => {
    // Source 800x1000, aspect 350/450: full-width crop would need height
    // 800/(350/450) ≈ 1028.6 > 1000, so the crop is height-limited.
    const plan = computeRenderPlan(800, 1000, {
      targetWidth: 350,
      targetHeight: 450,
      transform: DEFAULT_TRANSFORM,
      flattenWhite: false,
    });
    expect(plan.cropH).toBeCloseTo(1000);
    expect(plan.cropW).toBeCloseTo(1000 * (350 / 450));
  });

  it('zoom divides the crop region', () => {
    const zoomed = computeRenderPlan(800, 1000, {
      targetWidth: 350,
      targetHeight: 450,
      transform: { ...DEFAULT_TRANSFORM, zoom: 2 },
      flattenWhite: false,
    });
    const plain = computeRenderPlan(800, 1000, {
      targetWidth: 350,
      targetHeight: 450,
      transform: DEFAULT_TRANSFORM,
      flattenWhite: false,
    });
    expect(zoomed.cropW).toBeCloseTo(plain.cropW / 2);
    expect(zoomed.cropH).toBeCloseTo(plain.cropH / 2);
  });

  it('never produces an output smaller than 1px', () => {
    const plan = computeRenderPlan(10, 10, {
      targetWidth: 0.2,
      transform: DEFAULT_TRANSFORM,
      flattenWhite: false,
    });
    expect(plan.outW).toBe(1);
    expect(plan.outH).toBe(1);
  });
});
