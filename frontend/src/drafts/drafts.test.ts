import { describe, expect, it } from 'vitest';
import {
  createMemoryDraftStore, draftDaysRemaining, draftExpiryDate, draftProgress,
  isDraftExpired, isDraftExpiringSoon, listDrafts, loadDraft, saveDraft,
  DAY_MS, DRAFT_EXPIRY_MS,
  type ExamDraft,
} from './drafts';

const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);

function draft(overrides: Partial<ExamDraft> = {}): ExamDraft {
  return {
    slug: 'jee-main',
    label: 'JEE Main 2027',
    savedAt: NOW,
    files: { photo: { blob: new Blob(['x'], { type: 'image/jpeg' }), name: 'photo.jpg' } },
    confirmations: {},
    ...overrides,
  };
}

describe('exam drafts (owner directions, 2026-12-08)', () => {
  it('keeps one draft per exam: saving again replaces it, never duplicates', async () => {
    const store = createMemoryDraftStore();
    await saveDraft(store, draft({ savedAt: NOW - 5 * DAY_MS }));
    await saveDraft(store, draft({
      savedAt: NOW,
      files: {
        photo: { blob: new Blob(['x'], { type: 'image/jpeg' }), name: 'photo.jpg' },
        signature: { blob: new Blob(['y'], { type: 'image/jpeg' }), name: 'sign.jpg' },
      },
    }));
    const all = await listDrafts(store, NOW);
    expect(all).toHaveLength(1);
    expect(all[0].savedAt).toBe(NOW);
    expect(Object.keys(all[0].files).sort()).toEqual(['photo', 'signature']);
    // A different exam is a different draft.
    await saveDraft(store, draft({ slug: 'ssc-cgl', label: 'SSC CGL 2026' }));
    expect(await listDrafts(store, NOW)).toHaveLength(2);
  });

  it('expires a draft exactly 30 days after it was saved', () => {
    expect(DRAFT_EXPIRY_MS).toBe(30 * DAY_MS);
    const saved = draft({ savedAt: NOW - 29 * DAY_MS });
    expect(isDraftExpired(saved, NOW)).toBe(false);
    expect(isDraftExpired(draft({ savedAt: NOW - 30 * DAY_MS }), NOW)).toBe(true);
    expect(isDraftExpired(draft({ savedAt: NOW - 31 * DAY_MS }), NOW)).toBe(true);
    expect(draftExpiryDate(NOW)).toBe(NOW + 30 * DAY_MS);
  });

  it('deletes expired drafts when they are loaded or listed', async () => {
    const store = createMemoryDraftStore();
    await saveDraft(store, draft({ savedAt: NOW - 40 * DAY_MS }));
    await saveDraft(store, draft({ slug: 'ssc-cgl', label: 'SSC CGL 2026', savedAt: NOW - DAY_MS }));
    expect(await loadDraft(store, 'jee-main', NOW)).toBeUndefined();
    expect((await listDrafts(store, NOW)).map((d) => d.slug)).toEqual(['ssc-cgl']);
    expect(await store.all()).toHaveLength(1);
  });

  it('warns when 3 days or fewer remain, and only then', () => {
    expect(isDraftExpiringSoon(draft({ savedAt: NOW - 27 * DAY_MS }), NOW)).toBe(true);
    expect(draftDaysRemaining(draft({ savedAt: NOW - 27 * DAY_MS }), NOW)).toBe(3);
    expect(isDraftExpiringSoon(draft({ savedAt: NOW - 28 * DAY_MS }), NOW)).toBe(true);
    expect(draftDaysRemaining(draft({ savedAt: NOW - 28 * DAY_MS }), NOW)).toBe(2);
    expect(isDraftExpiringSoon(draft({ savedAt: NOW - 26 * DAY_MS }), NOW)).toBe(false);
    expect(isDraftExpiringSoon(draft({ savedAt: NOW }), NOW)).toBe(false);
    // An already-expired draft is not "expiring soon" — it is gone.
    expect(isDraftExpiringSoon(draft({ savedAt: NOW - 31 * DAY_MS }), NOW)).toBe(false);
    expect(draftDaysRemaining(draft({ savedAt: NOW - 31 * DAY_MS }), NOW)).toBe(0);
  });

  it('counts progress against the exam’s required upload documents', () => {
    const withTwo = draft({
      files: {
        photo: { blob: new Blob(['x']), name: 'p.jpg' },
        signature: { blob: new Blob(['y']), name: 's.jpg' },
      },
    });
    expect(draftProgress(withTwo, ['photo', 'signature', 'class10-evidence']))
      .toEqual({ done: 2, total: 3 });
    expect(draftProgress(withTwo, [])).toEqual({ done: 0, total: 0 });
  });
});
