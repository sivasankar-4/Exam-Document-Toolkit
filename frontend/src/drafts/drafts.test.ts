import { describe, expect, it, vi } from 'vitest';
import {
  createDatabaseOpener, createIndexedDbDraftStore, createMemoryDraftStore, DraftStorageBlockedError, draftDaysRemaining, draftExpiryDate, draftProgress,
  isDraftExpired, isDraftExpiringSoon, listDrafts, loadDraft, saveDraft, storageErrorMessage,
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

/**
 * Transaction lifecycle (Phase 3 Prompt 1): a fake IndexedDB whose
 * request and transaction events are fired explicitly, in order, so
 * "request succeeded but commit aborted" is deterministic.
 */
describe('IndexedDB transaction completion', () => {
  type Outcome = 'complete' | 'abort' | 'error';
  function fakeStore(outcome: Outcome, txError: Error | null = null) {
    const events: string[] = [];
    const openDb = async () => ({
      transaction: () => {
        const tx: Record<string, unknown> = {
          error: txError,
          objectStore: () => {
            const request = () => {
              events.push('request-created');
              const req: Record<string, unknown> = { result: undefined, error: null };
              queueMicrotask(() => {
                events.push('request-success');
                (req.onsuccess as () => void)?.();
                queueMicrotask(() => {
                  events.push(`tx-${outcome}`);
                  (tx[`on${outcome}`] as () => void)?.();
                  // Native IndexedDB: an unhandled transaction error is
                  // always followed by abort, which settles the operation.
                  if (outcome === 'error') {
                    queueMicrotask(() => {
                      events.push('tx-abort');
                      (tx.onabort as () => void)?.();
                    });
                  }
                });
              });
              return req;
            };
            return { put: request, delete: request, clear: request, get: request, getAll: request };
          },
        };
        return tx;
      },
      close: () => events.push('db-closed'),
    }) as unknown as IDBDatabase;
    return { store: createIndexedDbDraftStore(openDb), events };
  }
  const draft = {
    slug: 'jee-main', label: 'JEE Main', savedAt: 0, files: {}, confirmations: {},
  };

  it('resolves a write only after the transaction completes', async () => {
    const { store, events } = fakeStore('complete');
    await store.put(draft);
    expect(events).toEqual(['request-created', 'request-success', 'tx-complete']);
  });

  it('rejects when the request succeeds but the transaction aborts', async () => {
    const { store } = fakeStore('abort', new Error('commit failed'));
    await expect(store.put(draft)).rejects.toThrow('commit failed');
  });

  it('rejects on transaction error', async () => {
    const { store } = fakeStore('error', new Error('tx failed'));
    await expect(store.put(draft)).rejects.toThrow('tx failed');
  });

  it('propagates QuotaExceededError identifiably', async () => {
    const quota = new DOMException('storage full', 'QuotaExceededError');
    const { store } = fakeStore('abort', quota);
    await expect(store.put(draft)).rejects.toMatchObject({ name: 'QuotaExceededError' });
  });

  it('delete and clear failures never report success', async () => {
    const { store } = fakeStore('abort', new Error('nope'));
    await expect(store.remove('jee-main')).rejects.toThrow('nope');
    await expect(store.clear()).rejects.toThrow('nope');
  });

  it('request failure rejects with the original error after transaction settlement', async () => {
    const events: string[] = [];
    const requestError = new DOMException('request blew up', 'DataError');
    const openDb = async () => ({
      transaction: () => {
        const tx: Record<string, unknown> = { error: new Error('tx aborted') };
        tx.objectStore = () => ({
          put: () => {
            events.push('request-created');
            const req: Record<string, unknown> = { result: undefined, error: requestError };
            queueMicrotask(() => {
              events.push('request-error');
              (req.onerror as () => void)?.();
              queueMicrotask(() => {
                events.push('tx-abort');
                (tx.onabort as () => void)?.();
              });
            });
            return req;
          },
        });
        return tx;
      },
      close: () => events.push('db-closed'),
    }) as unknown as IDBDatabase;
    const store = createIndexedDbDraftStore(openDb);
    await expect(store.put(draft)).rejects.toBe(requestError);
    expect(events).toEqual(['request-created', 'request-error', 'tx-abort']);
  });

  it('tx error does not settle; abort rejects with the original request error', async () => {
    const events: string[] = [];
    const requestError = new DOMException('request blew up', 'DataError');
    let settled = false;
    const openDb = async () => ({
      transaction: () => {
        const tx: Record<string, unknown> = { error: new Error('tx error') };
        tx.objectStore = () => ({
          put: () => {
            events.push('request-created');
            const req: Record<string, unknown> = { result: undefined, error: requestError };
            queueMicrotask(() => {
              events.push('request-error');
              (req.onerror as () => void)?.();
              queueMicrotask(() => {
                events.push('tx-error');
                (tx.onerror as () => void)?.();
                expect(settled).toBe(false);
                expect(settled).toBe(false);
                queueMicrotask(() => {
                  events.push('tx-abort');
                  (tx.onabort as () => void)?.();
                });
              });
            });
            return req;
          },
        });
        return tx;
      },
      close: () => events.push('db-closed'),
    }) as unknown as IDBDatabase;
    const store = createIndexedDbDraftStore(openDb);
    const operation = store.put(draft);
    void operation.then(() => { settled = true; }, () => { settled = true; });
    await expect(operation).rejects.toBe(requestError);
    expect(settled).toBe(true);
    expect(events).toEqual(['request-created', 'request-error', 'tx-error', 'tx-abort']);
  });

  it('database open failure rejects cleanly', async () => {
    const store = createIndexedDbDraftStore(async () => {
      throw new Error('IndexedDB could not be opened.');
    });
    await expect(store.put(draft)).rejects.toThrow('IndexedDB could not be opened.');
    await expect(store.get('jee-main')).rejects.toThrow('IndexedDB could not be opened.');
  });
});

describe('corrupt draft record validation', () => {
  const valid = () => draft();
  const corruptCases: Array<[string, unknown]> = [
    ['null record', null],
    ['non-object record', 'draft'],
    ['array record', []],
    ['missing slug', { ...valid(), slug: undefined }],
    ['empty slug', { ...valid(), slug: '' }],
    ['invalid label', { ...valid(), label: 42 }],
    ['invalid savedAt', { ...valid(), savedAt: 'yesterday' }],
    ['non-finite savedAt', { ...valid(), savedAt: Number.NaN }],
    ['invalid files object', { ...valid(), files: [] }],
    ['missing file blob', { ...valid(), files: { photo: { name: 'photo.jpg' } } }],
    ['non-blob file', { ...valid(), files: { photo: { blob: 'bytes', name: 'photo.jpg' } } }],
    ['invalid file name', { ...valid(), files: { photo: { blob: new Blob(['x']), name: '' } } }],
    ['invalid confirmations object', { ...valid(), confirmations: 'yes' }],
    ['invalid confirmation value', { ...valid(), confirmations: { photo: 'yes' } }],
    ['files is a Date', { ...valid(), files: new Date() }],
    ['files is a Blob', { ...valid(), files: new Blob(['x']) }],
    ['files is a Map', { ...valid(), files: new Map() }],
    ['confirmations is a Date', { ...valid(), confirmations: new Date() }],
    ['confirmations is a Blob', { ...valid(), confirmations: new Blob(['x']) }],
    ['confirmations is a Map', { ...valid(), confirmations: new Map() }],
    ['out-of-range savedAt', { ...valid(), savedAt: 8.64e15 + 1 }],
  ];

  it.each(corruptCases)('%s is rejected and removed, never restored', async (_name, record) => {
    const inner = createMemoryDraftStore();
    const removed: string[] = [];
    const store = {
      ...inner,
      get: async () => record as ExamDraft,
      remove: async (slug: string) => { removed.push(slug); },
    };
    await expect(loadDraft(store, 'jee-main', NOW)).resolves.toBeUndefined();
    expect(removed).toEqual(['jee-main']);
  });

  it('valid record alongside a corrupt one still lists; corrupt is removed', async () => {
    const store = createMemoryDraftStore();
    await store.put(draft({ slug: 'ssc-cgl', label: 'SSC CGL' }));
    await store.put({ ...draft(), savedAt: Number.NaN } as ExamDraft);
    const listed = await listDrafts(store, NOW);
    expect(listed.map((d) => d.slug)).toEqual(['ssc-cgl']);
    await expect(store.get('jee-main')).resolves.toBeUndefined();
    await expect(loadDraft(store, 'ssc-cgl', NOW)).resolves.toMatchObject({ slug: 'ssc-cgl' });
  });

  it('corrupt record removal failure does not crash or hide valid drafts', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const inner = createMemoryDraftStore();
    await inner.put(draft({ slug: 'ssc-cgl', label: 'SSC CGL' }));
    await inner.put({ ...draft(), files: null } as unknown as ExamDraft);
    const store = {
      ...inner,
      remove: async () => { throw new Error('remove failed'); },
    };
    const listed = await listDrafts(store, NOW);
    expect(listed.map((d) => d.slug)).toEqual(['ssc-cgl']);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('corrupt empty-string slug is excluded and removal attempted with that key', async () => {
    const inner = createMemoryDraftStore();
    await inner.put(draft({ slug: 'ssc-cgl', label: 'SSC CGL' }));
    const removed: string[] = [];
    const store = {
      ...inner,
      all: async () => [...(await inner.all()), { ...draft(), slug: '' } as ExamDraft],
      remove: async (slug: string) => { removed.push(slug); },
    };
    const listed = await listDrafts(store, NOW);
    expect(listed.map((d) => d.slug)).toEqual(['ssc-cgl']);
    expect(removed).toEqual(['']);
  });

  it('existing valid drafts load and restore normally', async () => {
    const store = createMemoryDraftStore();
    await saveDraft(store, draft({ confirmations: { photo: true } }));
    const loaded = await loadDraft(store, 'jee-main', NOW);
    expect(loaded?.files.photo.name).toBe('photo.jpg');
    expect(loaded?.confirmations).toEqual({ photo: true });
  });
});

describe('conditional answers in drafts', () => {
  it('saving persists answers; loading restores exact values; re-save updates one draft', async () => {
    const store = createMemoryDraftStore();
    await saveDraft(store, draft({ answers: { 'is-sc-st': true, 'is-pwd': '__not-sure__' } }));
    await saveDraft(store, draft({ answers: { 'is-sc-st': false } }));
    const loaded = await loadDraft(store, 'jee-main', NOW);
    expect(loaded?.answers).toEqual({ 'is-sc-st': false });
    expect(await listDrafts(store, NOW)).toHaveLength(1);
  });

  it('older draft without answers loads with files and confirmations intact', async () => {
    const store = createMemoryDraftStore();
    await store.put(draft({ confirmations: { photo: true } }));
    const loaded = await loadDraft(store, 'jee-main', NOW);
    expect(loaded?.answers).toBeUndefined();
    expect(loaded?.files.photo.name).toBe('photo.jpg');
    expect(loaded?.confirmations).toEqual({ photo: true });
  });

  it('boolean and not-sure sentinel answers are valid; unsupported strings dropped', async () => {
    const store = createMemoryDraftStore();
    await store.put(draft({ answers: { a: true, b: false, c: '__not-sure__' } }));
    expect((await loadDraft(store, 'jee-main', NOW))?.answers)
      .toEqual({ a: true, b: false, c: '__not-sure__' });
    await store.put(draft({ answers: { a: 'maybe' } }));
    const loaded = await loadDraft(store, 'jee-main', NOW);
    expect(loaded?.answers).toBeUndefined();
    expect(loaded?.files.photo.name).toBe('photo.jpg');
  });

  it('malformed answers are dropped, draft and other drafts survive', async () => {
    const store = createMemoryDraftStore();
    await store.put({ ...draft(), answers: { 'is-sc-st': 42 } } as unknown as ExamDraft);
    await store.put(draft({ slug: 'ssc-cgl', label: 'SSC CGL', answers: { x: true } }));
    const loaded = await loadDraft(store, 'jee-main', NOW);
    expect(loaded?.answers).toBeUndefined();
    expect(loaded?.files.photo.name).toBe('photo.jpg');
    const listed = await listDrafts(store, NOW);
    expect(listed.map((d) => d.slug).sort()).toEqual(['jee-main', 'ssc-cgl']);
    expect(listed.find((d) => d.slug === 'ssc-cgl')?.answers).toEqual({ x: true });
  });
});

describe('storage error classification', () => {
  it('quota, unavailable and generic errors get safe actionable messages', () => {
    expect(storageErrorMessage(new DOMException('x', 'QuotaExceededError'), 'save'))
      .toContain('storage is full');
    expect(storageErrorMessage(new Error('IndexedDB could not be opened.'), 'load'))
      .toContain('unavailable');
    expect(storageErrorMessage(new DOMException('x', 'InvalidStateError'), 'save'))
      .toContain('unavailable');
    expect(storageErrorMessage(new Error('boom secret detail'), 'save'))
      .toBe('Draft was not saved. Your work stays on this page — try again.');
    expect(storageErrorMessage(new Error('boom'), 'delete')).toContain('could not be deleted');
  });
});

describe('IndexedDB connection lifecycle', () => {
  function fakeOpenRequest() {
    const req: Record<string, unknown> = {
      result: {
        objectStoreNames: { contains: () => true },
        close: vi.fn(),
        onversionchange: null,
      },
      error: null,
    };
    return req;
  }

  it('concurrent callers share one opening; connection is cached', async () => {
    let opens = 0;
    const req = fakeOpenRequest();
    const open = createDatabaseOpener(() => { opens += 1; return req as unknown as IDBOpenDBRequest; });
    const first = open();
    const second = open();
    (req.onsuccess as () => void)();
    expect(await first).toBe(await second);
    expect(await open()).toBe(await first);
    expect(opens).toBe(1);
  });

  it('blocked opening rejects identifiably; retry after release succeeds', async () => {
    const requests: Array<Record<string, unknown>> = [];
    const open = createDatabaseOpener(() => {
      const req = fakeOpenRequest();
      requests.push(req);
      return req as unknown as IDBOpenDBRequest;
    });
    const blocked = open();
    (requests[0].onblocked as () => void)();
    await expect(blocked).rejects.toMatchObject({ name: 'DraftStorageBlockedError' });
    expect(storageErrorMessage(new DraftStorageBlockedError(), 'save'))
      .toContain('Another tab');
    const retry = open();
    expect(requests).toHaveLength(2);
    (requests[1].onsuccess as () => void)();
    await expect(retry).resolves.toBeTruthy();
  });

  it('failed opening does not cache the rejection; retry works', async () => {
    const requests: Array<Record<string, unknown>> = [];
    const open = createDatabaseOpener(() => {
      const req = fakeOpenRequest();
      requests.push(req);
      return req as unknown as IDBOpenDBRequest;
    });
    const failed = open();
    requests[0].error = new Error('open failed');
    (requests[0].onerror as () => void)();
    await expect(failed).rejects.toThrow('open failed');
    const retry = open();
    (requests[1].onsuccess as () => void)();
    await expect(retry).resolves.toBeTruthy();
  });

  it('versionchange closes the connection and next operation reopens', async () => {
    const requests: Array<Record<string, unknown>> = [];
    const open = createDatabaseOpener(() => {
      const req = fakeOpenRequest();
      requests.push(req);
      return req as unknown as IDBOpenDBRequest;
    });
    const first = open();
    (requests[0].onsuccess as () => void)();
    const db = await first;
    (db.onversionchange as () => void)();
    expect((db as unknown as { close: ReturnType<typeof vi.fn> }).close).toHaveBeenCalled();
    const second = open();
    expect(requests).toHaveLength(2);
    (requests[1].onsuccess as () => void)();
    expect(await second).not.toBe(db);
  });
});

describe('blocked open late events', () => {
  function fakeOpenRequest() {
    return {
      result: {
        objectStoreNames: { contains: () => true },
        close: vi.fn(),
        onversionchange: null,
      },
      error: null,
    } as Record<string, unknown>;
  }

  it('late success after blocked rejection closes orphan, retry unaffected', async () => {
    const requests: Array<Record<string, unknown>> = [];
    const open = createDatabaseOpener(() => {
      const req = fakeOpenRequest();
      requests.push(req);
      return req as unknown as IDBOpenDBRequest;
    });
    const first = open();
    (requests[0].onblocked as () => void)();
    await expect(first).rejects.toMatchObject({ name: 'DraftStorageBlockedError' });
    const second = open();
    expect(requests).toHaveLength(2);
    // Original request finally succeeds: its connection must close.
    (requests[0].onsuccess as () => void)();
    const orphan = requests[0].result as { close: ReturnType<typeof vi.fn> };
    expect(orphan.close).toHaveBeenCalledTimes(1);
    // Retry remains the cached attempt and succeeds normally.
    expect(open()).toBe(second);
    (requests[1].onsuccess as () => void)();
    await expect(second).resolves.toBe(requests[1].result);
  });

  it('late error after blocked rejection does not clear retry cache', async () => {
    const requests: Array<Record<string, unknown>> = [];
    const open = createDatabaseOpener(() => {
      const req = fakeOpenRequest();
      requests.push(req);
      return req as unknown as IDBOpenDBRequest;
    });
    const first = open();
    (requests[0].onblocked as () => void)();
    await expect(first).rejects.toMatchObject({ name: 'DraftStorageBlockedError' });
    const second = open();
    requests[0].error = new Error('late failure');
    (requests[0].onerror as () => void)();
    expect(open()).toBe(second);
    (requests[1].onsuccess as () => void)();
    await expect(second).resolves.toBe(requests[1].result);
  });
});

describe('versionchange during a running transaction', () => {
  it('close does not abort the started transaction; next operation reopens', async () => {
    const requests: Array<Record<string, unknown>> = [];
    const open = createDatabaseOpener(() => {
      const req: Record<string, unknown> = { error: null };
      req.result = {
        objectStoreNames: { contains: () => true },
        close: vi.fn(),
        onversionchange: null,
        transaction: () => {
          const tx: Record<string, unknown> = { error: null };
          tx.objectStore = () => ({
            put: () => {
              const request: Record<string, unknown> = { result: undefined, error: null };
              queueMicrotask(() => {
                (request.onsuccess as () => void)?.();
                // Transaction completes after versionchange fired.
                queueMicrotask(() => (tx.oncomplete as () => void)?.());
              });
              return request;
            },
          });
          return tx;
        },
      };
      requests.push(req);
      return req as unknown as IDBOpenDBRequest;
    });
    const store = createIndexedDbDraftStore(open);
    const saving = store.put(draft());
    // Let the open succeed and the transaction start.
    (requests[0].onsuccess as () => void)();
    await Promise.resolve();
    const db = requests[0].result as { close: ReturnType<typeof vi.fn>; onversionchange: () => void };
    db.onversionchange();
    expect(db.close).toHaveBeenCalledTimes(1);
    // Already-started transaction completes normally despite the close.
    await expect(saving).resolves.toBeUndefined();
    // Subsequent operation opens a new connection.
    const again = store.put(draft());
    expect(requests).toHaveLength(2);
    (requests[1].onsuccess as () => void)();
    await expect(again).resolves.toBeUndefined();
  });
});
