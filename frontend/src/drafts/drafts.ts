/**
 * Exam drafts (owner directions, 2026-12-08): an applicant can save the
 * documents they have prepared so far on an exam page and come back later
 * — photo and signature today, the certificate tomorrow — without
 * uploading everything again.
 *
 * Design, exactly as the owner set it:
 * - Drafts live ONLY in this browser, in IndexedDB on this device.
 *   Nothing is uploaded to any server; this module makes no network calls.
 * - One draft per exam, keyed by the exam slug. Saving again replaces the
 *   same draft — duplicates cannot exist.
 * - Drafts expire 30 days after they are saved. Expired drafts are
 *   deleted when a page loads them; saving again refreshes the 30 days.
 * - The limitations are stated on the My Drafts page, not hidden: clearing
 *   browser data deletes drafts, private browsing may not keep them,
 *   storage space varies by browser and device, and drafts never sync to
 *   another device.
 */

export interface DraftFile {
  blob: Blob;
  /** The file's name on the applicant's device, kept so a restored file
   *  keeps a sensible name. */
  name: string;
}

export interface ExamDraft {
  /** Exam slug — also the store key, which is what enforces one draft
   *  per exam. */
  slug: string;
  /** Exam label shown on the My Drafts card, e.g. "SSC CGL 2026". */
  label: string;
  /** When the draft was last saved, ms since the epoch. */
  savedAt: number;
  files: Record<string, DraftFile>;
  confirmations: Record<string, boolean>;
}

/** The storage operations the drafts layer needs. The production
 *  implementation is IndexedDB; tests use the in-memory one below. */
export interface DraftStore {
  get(slug: string): Promise<ExamDraft | undefined>;
  put(draft: ExamDraft): Promise<void>;
  remove(slug: string): Promise<void>;
  all(): Promise<ExamDraft[]>;
  clear(): Promise<void>;
}

export const DAY_MS = 24 * 60 * 60 * 1000;
/** Drafts expire 30 days after they are saved (owner, 2026-12-08). */
export const DRAFT_EXPIRY_MS = 30 * DAY_MS;
/** At this many days remaining (or fewer) the card warns the applicant. */
export const EXPIRING_SOON_DAYS = 3;

export function draftExpiryDate(savedAt: number): number {
  return savedAt + DRAFT_EXPIRY_MS;
}

export function isDraftExpired(draft: ExamDraft, now: number): boolean {
  return now >= draftExpiryDate(draft.savedAt);
}

/** Whole days left before expiry, rounded up; 0 once expired. */
export function draftDaysRemaining(draft: ExamDraft, now: number): number {
  const left = draftExpiryDate(draft.savedAt) - now;
  return left <= 0 ? 0 : Math.ceil(left / DAY_MS);
}

export function isDraftExpiringSoon(draft: ExamDraft, now: number): boolean {
  return !isDraftExpired(draft, now) && draftDaysRemaining(draft, now) <= EXPIRING_SOON_DAYS;
}

/** Save (or replace) the draft for its exam — the store key is the slug,
 *  so a second save for the same exam updates the one draft. */
export async function saveDraft(store: DraftStore, draft: ExamDraft): Promise<void> {
  await store.put(draft);
}

/** Load one exam's draft, deleting and reporting it as absent if the
 *  30 days have run out. */
export async function loadDraft(store: DraftStore, slug: string, now: number): Promise<ExamDraft | undefined> {
  const draft = await store.get(slug);
  if (!draft) return undefined;
  if (isDraftExpired(draft, now)) {
    await store.remove(slug);
    return undefined;
  }
  return draft;
}

/** All live drafts, newest first; expired ones are deleted as found. */
export async function listDrafts(store: DraftStore, now: number): Promise<ExamDraft[]> {
  const drafts = await store.all();
  const live: ExamDraft[] = [];
  for (const draft of drafts) {
    if (isDraftExpired(draft, now)) await store.remove(draft.slug);
    else live.push(draft);
  }
  return live.sort((a, b) => b.savedAt - a.savedAt);
}

/** "{done} of {total}" progress for a My Drafts card: how many of the
 *  exam's required upload documents are in the draft. */
export function draftProgress(
  draft: ExamDraft,
  requiredDocumentKeys: readonly string[],
): { done: number; total: number } {
  return {
    done: requiredDocumentKeys.filter((key) => draft.files[key]).length,
    total: requiredDocumentKeys.length,
  };
}

/** Short date for draft lines, e.g. "7 Dec 2026". */
export function formatDraftDate(ms: number): string {
  return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** In-memory store with the same semantics — used by tests, and handy as
 *  a fallback shape reference. Holds drafts in a Map keyed by slug. */
export function createMemoryDraftStore(): DraftStore {
  const drafts = new Map<string, ExamDraft>();
  return {
    async get(slug) {
      return drafts.get(slug);
    },
    async put(draft) {
      drafts.set(draft.slug, draft);
    },
    async remove(slug) {
      drafts.delete(slug);
    },
    async all() {
      return [...drafts.values()];
    },
    async clear() {
      drafts.clear();
    },
  };
}

const DB_NAME = 'exam-document-toolkit';
const STORE_NAME = 'drafts';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) {
        request.result.createObjectStore(STORE_NAME, { keyPath: 'slug' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB could not be opened.'));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => Promise<T> | T,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await run(db.transaction(STORE_NAME, mode).objectStore(STORE_NAME));
  } finally {
    db.close();
  }
}

/** The production store: raw IndexedDB, no dependency. Blobs are stored
 *  as-is (structured clone), so a draft keeps the actual file bytes on
 *  the device — never a copy on any server. */
export function createIndexedDbDraftStore(): DraftStore {
  return {
    get(slug) {
      return withStore('readonly', (store) => requestResult(store.get(slug))) as Promise<ExamDraft | undefined>;
    },
    put(draft) {
      return withStore('readwrite', async (store) => {
        await requestResult(store.put(draft));
      });
    },
    remove(slug) {
      return withStore('readwrite', async (store) => {
        await requestResult(store.delete(slug));
      });
    },
    all() {
      return withStore('readonly', (store) => requestResult(store.getAll())) as Promise<ExamDraft[]>;
    },
    clear() {
      return withStore('readwrite', async (store) => {
        await requestResult(store.clear());
      });
    },
  };
}

let sharedStore: DraftStore | null = null;

/** The one store the pages share. */
export function draftStore(): DraftStore {
  sharedStore ??= createIndexedDbDraftStore();
  return sharedStore;
}
