import { describe, expect, it } from 'vitest';
import { EXAM_PROFILE_META } from './profileMeta';
import { EXAM_PROFILE_ENTRIES, profileEntryForSlug } from './profiles';

describe('profile metadata registry', () => {
  it('matches all 19 full profiles', () => {
    expect(EXAM_PROFILE_META).toHaveLength(19);
    for (const meta of EXAM_PROFILE_META) {
      const entry = profileEntryForSlug(meta.slug);
      expect(entry, meta.slug).toBeDefined();
      expect(meta.examName).toBe(entry!.examName);
      expect(meta.categoryPath).toBe(entry!.categoryPath);
      expect(meta.scopeLabel).toBe(entry!.scopeLabel);
      expect(meta.sourceDescription).toBe(entry!.sourceDescription);
    }
    expect(EXAM_PROFILE_ENTRIES.map((e) => e.slug).sort())
      .toEqual(EXAM_PROFILE_META.map((m) => m.slug).sort());
  });
  it('labels contain literal characters, no HTML entities', () => {
    for (const meta of EXAM_PROFILE_META) {
      for (const value of [meta.scopeLabel, meta.examName, meta.sourceDescription]) {
        expect(value).not.toContain('&amp;');
      }
    }
    expect(EXAM_PROFILE_META.some((m) => m.scopeLabel.includes('&'))).toBe(true);
  });
  it('unknown slug resolves to undefined', () => {
    expect(profileEntryForSlug('no-such-exam')).toBeUndefined();
  });
});
