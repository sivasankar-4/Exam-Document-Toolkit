import { describe, expect, it } from 'vitest';
import { encodeToRangeWith, type EncodeOnce } from './encodeRange';

/**
 * Tests for the shared byte-range encoding algorithm, driven through a
 * stub "encode once" callback whose output size is a deterministic
 * function of quality. This covers the search logic honestly — the
 * actual canvas encoders behind the callback (toBlob / convertToBlob)
 * remain browser-only and are not faked here.
 */

/** Stub encoder: size grows linearly with quality (1000 bytes at q=0, 11000 at q=1). */
function linearEncoder(calls: { type: string; quality?: number }[]): EncodeOnce {
  return async (type, quality) => {
    calls.push({ type, quality });
    const size = type === 'image/png' ? 5000 : Math.round(1000 + (quality ?? 0) * 10000);
    return new Blob([new Uint8Array(size)], { type });
  };
}

describe('encodeToRangeWith', () => {
  it('encodes PNG exactly once, losslessly, and reports within-range', async () => {
    const calls: { type: string; quality?: number }[] = [];
    const result = await encodeToRangeWith(linearEncoder(calls), 'PNG', 1000, 10000);
    expect(calls).toHaveLength(1);
    expect(calls[0].type).toBe('image/png');
    expect(result.quality).toBeNull();
    expect(result.blob.size).toBe(5000);
    expect(result.withinRange).toBe(true);
    expect(result.note).toBe('PNG encoded losslessly within the configured size range of 1,000 bytes–10,000 bytes.');
  });

  it('reports PNG out-of-range honestly when the lossless size misses the range', async () => {
    const calls: { type: string; quality?: number }[] = [];
    const result = await encodeToRangeWith(linearEncoder(calls), 'PNG', null, 4000);
    expect(result.withinRange).toBe(false);
    expect(result.note).toContain('configured maximum of 4,000 bytes');
  });

  it('binary-searches JPEG quality to fit under maxBytes', async () => {
    const calls: { type: string; quality?: number }[] = [];
    // maxBytes 6000 → quality must be <= 0.5 with the linear stub.
    const result = await encodeToRangeWith(linearEncoder(calls), 'JPEG', null, 6000);
    expect(result.blob.size).toBeLessThanOrEqual(6000);
    expect(result.quality).not.toBeNull();
    expect(result.quality!).toBeLessThanOrEqual(0.5);
    expect(result.quality!).toBeGreaterThan(0.4);
    expect(result.withinRange).toBe(true);
    expect(result.note).toBe('JPEG encoded successfully at or below the configured maximum of 6,000 bytes.');
    // 8 search iterations, no extra final encode when a fit was found.
    expect(calls).toHaveLength(8);
  });

  it('falls back to the lowest quality and reports failure when nothing fits maxBytes', async () => {
    const calls: { type: string; quality?: number }[] = [];
    // Minimum possible stub size is 1000 (at q=0); maxBytes 500 can never fit.
    const result = await encodeToRangeWith(linearEncoder(calls), 'JPEG', null, 500);
    expect(result.quality).toBe(0.05);
    expect(result.withinRange).toBe(false);
    expect(result.note).toContain('configured maximum of 500 bytes');
    // 8 search iterations + 1 final encode at 0.05.
    expect(calls).toHaveLength(9);
  });

  it('uses quality 0.92 in a single encode when no maximum is set', async () => {
    const calls: { type: string; quality?: number }[] = [];
    const result = await encodeToRangeWith(linearEncoder(calls), 'JPEG', null, null);
    expect(calls).toHaveLength(1);
    expect(result.quality).toBe(0.92);
    expect(result.withinRange).toBe(true);
    expect(result.note).toBe(
      'JPEG encoded successfully. No file-size limit was checked, so this does not confirm exam compliance.',
    );
  });

  it('states the configured minimum when encoding meets a minimum-only limit', async () => {
    const calls: { type: string; quality?: number }[] = [];
    const result = await encodeToRangeWith(linearEncoder(calls), 'JPEG', 2000, null);
    expect(result.withinRange).toBe(true);
    expect(result.note).toBe('JPEG encoded successfully at or above the configured minimum of 2,000 bytes.');
  });

  it('reports below-minimum honestly instead of padding', async () => {
    const calls: { type: string; quality?: number }[] = [];
    const result = await encodeToRangeWith(linearEncoder(calls), 'JPEG', 20000, null);
    expect(result.withinRange).toBe(false);
    expect(result.note).toContain('configured minimum of 20,000 bytes');
    expect(result.note).toContain('never padded');
  });
});
