import { describe, expect, it } from 'vitest';
import { safeFileName } from './image';

/**
 * Tests for the pure helpers in the image processing module.
 *
 * Honest scope note: `renderCropped` and the canvas encoders behind
 * `encodeToRange` depend on the browser Canvas API
 * (HTMLCanvasElement.toBlob / 2d context), which does not exist in Node, so
 * they are NOT covered here — claiming otherwise would be a fake test. They
 * are exercised manually in a real browser. The pure logic they delegate
 * to IS covered elsewhere: crop geometry in cropMath.test.ts, the
 * byte-range search algorithm (via a stub encoder) in
 * encodeRange.test.ts, and worker message shaping / fallback selection
 * in imageWorkerProtocol.test.ts. Only the pure, canvas-free helper is
 * unit-tested in this file.
 */
describe('safeFileName', () => {
  it('lowercases and hyphenates spaces and punctuation', () => {
    expect(safeFileName('My Photo 2026!.JPG')).toBe('my-photo-2026-jpg');
  });

  it('keeps letters, digits, hyphens and underscores', () => {
    expect(safeFileName('signature_final-2')).toBe('signature_final-2');
  });

  it('trims leading and trailing separators', () => {
    expect(safeFileName('  --photo--  ')).toBe('photo');
  });

  it('falls back to "document" when nothing usable remains', () => {
    expect(safeFileName('   ')).toBe('document');
    expect(safeFileName('!!!')).toBe('document');
  });

  it('collapses runs of separators into one hyphen', () => {
    expect(safeFileName('a   b@@@c')).toBe('a-b-c');
  });
});
