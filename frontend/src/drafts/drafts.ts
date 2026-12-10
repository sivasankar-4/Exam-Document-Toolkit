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
  /** Conditional-question answers (question key -> true/false, or the
   *  exam's not-sure sentinel string). Optional: drafts saved before
   *  Phase 3 Prompt 4 have no answers and restore with defaults. */
  answers?: Record<string, boolean | string>;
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

/**
 * Runtime validation for records read back from storage. IndexedDB
 * contents are untrusted input — an older schema, a partial write or
 * manual tampering can leave anything behind, and TypeScript types do
 * not guarantee the stored shape. A record is valid only if every
 * field the app relies on is present and well-formed; anything else is
 * corrupt and must never be presented or partially restored.
 */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function isValidDraftRecord(value: unknown): value is ExamDraft {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (typeof record.slug !== 'string' || record.slug.length === 0) return false;
  if (typeof record.label !== 'string') return false;
  if (typeof record.savedAt !== 'number' || !Number.isFinite(record.savedAt)
    || Number.isNaN(new Date(record.savedAt).getTime())) return false;
  if (!isPlainObject(record.files)) return false;
  for (const entry of Object.values(record.files)) {
    if (typeof entry !== 'object' || entry === null) return false;
    const file = entry as Record<string, unknown>;
    if (!(file.blob instanceof Blob)) return false;
    if (typeof file.name !== 'string' || file.name.length === 0) return false;
  }
  if (!isPlainObject(record.confirmations)) return false;
  for (const confirmed of Object.values(record.confirmations)) {
    if (typeof confirmed !== 'boolean') return false;
  }
  return true;
}

/**
 * Answers are optional (older drafts lack them). A malformed answers
 * field never crashes or invalidates the whole draft: it is dropped,
 * preserving valid files and confirmations, and never treated as valid
 * answers. Returns the draft unchanged when answers are well-formed.
 */
export function sanitizeDraftAnswers(draft: ExamDraft): ExamDraft {
  if (draft.answers === undefined) return draft;
  const answers: unknown = draft.answers;
  // Supported values only: boolean, or the not-sure sentinel shared by
  // every exam profile ('__not-sure__'). Arbitrary strings are malformed.
  if (!isPlainObject(answers)
    || Object.values(answers).some((v) => typeof v !== 'boolean' && v !== '__not-sure__')) {
    const { answers: _dropped, ...rest } = draft;
    return rest;
  }
  return draft;
}

/** Remove a corrupt record so it cannot break future loads. Failure is
 *  reported (console) but never crashes the page or hides other
 *  drafts; the record stays excluded from results either way. */
async function removeCorrupt(store: DraftStore, slug: string): Promise<void> {
  try {
    await store.remove(slug);
  } catch (error) {
    console.warn(`Corrupt draft "${slug}" could not be removed from storage.`, error);
  }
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
  if (draft === undefined) return undefined;
  if (!isValidDraftRecord(draft)) {
    await removeCorrupt(store, slug);
    return undefined;
  }
  if (isDraftExpired(draft, now)) {
    await store.remove(slug);
    return undefined;
  }
  return sanitizeDraftAnswers(draft);
}

/** All live drafts, newest first; expired ones are deleted as found. */
export async function listDrafts(store: DraftStore, now: number): Promise<ExamDraft[]> {
  const drafts = await store.all();
  const live: ExamDraft[] = [];
  for (const draft of drafts) {
    if (!isValidDraftRecord(draft)) {
      // Isolate the corrupt record; valid drafts stay accessible. Any
      // string slug — including empty — is a usable IndexedDB key, so
      // removal is attempted. A missing/non-string slug cannot be
      // addressed through the key-based DraftStore API, so that record
      // is left excluded but not removed.
      const slug = (draft as { slug?: unknown } | null)?.slug;
      if (typeof slug === 'string') await removeCorrupt(store, slug);
    } else if (isDraftExpired(draft, now)) await store.remove(draft.slug);
    else live.push(sanitizeDraftAnswers(draft));
  }
  return live.sort((a, b) => b.savedAt - a.savedAt);
}

/** "{done} of {total}" progress for a My Drafts card: how many required
 *  upload files are in the draft. */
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

/** Error for an open blocked by another tab's connection. Identifiable
 *  by name so the UI can give accurate, actionable wording. */
export class DraftStorageBlockedError extends Error {
  constructor() {
    super('Draft storage is blocked by another tab.');
    this.name = 'DraftStorageBlockedError';
  }
}

/**
 * Cached connection opener (Phase 3 Prompt 6):
 * - Concurrent callers share one opening operation.
 * - A blocked open rejects with DraftStorageBlockedError instead of
 *   waiting forever; the cache clears so a later retry can succeed
 *   once the blocking tab closes/refreshes.
 * - A failed open never leaves a rejected promise cached.
 * - `versionchange` (another tab upgrading) closes this connection and
 *   clears the cache; the next operation reopens. Transactions already
 *   running are not interrupted by the close call itself — IndexedDB
 *   finishes them before the version change proceeds.
 */
export function createDatabaseOpener(
  openRequest: () => IDBOpenDBRequest = () => indexedDB.open(DB_NAME, 1),
): () => Promise<IDBDatabase> {
  let cached: Promise<IDBDatabase> | null = null;
  return () => {
    if (cached) return cached;
    // Attempt identity: events from a superseded attempt (e.g. late
    // success after a blocked rejection) must not touch a newer
    // attempt's cache or leak an orphaned connection.
    let attempt: Promise<IDBDatabase>;
    let settled = false;
    attempt = new Promise<IDBDatabase>((resolve, reject) => {
      const request = openRequest();
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(STORE_NAME)) {
          request.result.createObjectStore(STORE_NAME, { keyPath: 'slug' });
        }
      };
      request.onblocked = () => {
        if (settled) return;
        settled = true;
        if (cached === attempt) cached = null;
        reject(new DraftStorageBlockedError());
      };
      request.onsuccess = () => {
        const db = request.result;
        if (settled) {
          // Late success after blocked rejection: close immediately so
          // no orphaned connection survives.
          db.close();
          return;
        }
        settled = true;
        db.onversionchange = () => {
          db.close();
          if (cached === attempt) cached = null;
        };
        resolve(db);
      };
      request.onerror = () => {
        if (settled) return;
        settled = true;
        if (cached === attempt) cached = null;
        reject(request.error ?? new Error('IndexedDB could not be opened.'));
      };
    });
    cached = attempt;
    return attempt;
  };
}

const openDatabase = createDatabaseOpener();

/**
 * Run one request in a transaction and settle only with the
 * transaction itself.
 *
 * The request is created synchronously, in the same task that creates
 * the transaction, while the transaction is guaranteed active — no
 * await sits between transaction creation and request scheduling, so
 * the transaction can never go inactive first. The request's result is
 * captured from its success event, but the returned promise resolves
 * only on `tx.oncomplete` (committed): a request can succeed and the
 * transaction still abort (quota, commit failure), which previously
 * reported a false "Draft saved". `request.onerror` captures the
 * original request error and `tx.onerror` captures the transaction
 * error — neither settles the promise, because a request error bubbles
 * through the transaction before the abort event. Only `tx.onabort`
 * (rejects, preferring the original request error) and `tx.oncomplete`
 * (resolves if no request error was captured, otherwise rejects with
 * it) settle the operation. The connection is cached and shared; it
 * closes on versionchange, never mid-transaction.
 */
async function withStore<T>(
  openDb: () => Promise<IDBDatabase>,
  mode: IDBTransactionMode,
  createRequest: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  {
    const tx = db.transaction(STORE_NAME, mode);
    const request = createRequest(tx.objectStore(STORE_NAME));
    return await new Promise<T>((resolve, reject) => {
      let result: T;
      let requestError: unknown = null;
      request.onsuccess = () => {
        result = request.result;
      };
      // Capture, don't settle yet: the promise settles with the
      // transaction, so the connection never closes mid-transaction.
      // The original request error wins over the transaction's.
      request.onerror = () => {
        requestError = request.error ?? new Error('IndexedDB request failed.');
      };
      tx.oncomplete = () => {
        if (requestError) reject(requestError);
        else resolve(result);
      };
      // A request error bubbles through the transaction before the
      // abort event; capture only — settling here would close the
      // connection before the transaction has settled.
      let txError: unknown = null;
      tx.onerror = () => {
        txError = tx.error ?? new Error('IndexedDB transaction failed.');
      };
      tx.onabort = () => reject(
        requestError ?? txError ?? tx.error ?? new Error('IndexedDB transaction was aborted.'),
      );
    });
  }
}

/** The production store: raw IndexedDB, no dependency. Blobs are stored
 *  as-is (structured clone), so a draft keeps the actual file bytes on
 *  the device — never a copy on any server. `openDb` is injectable so
 *  tests can drive transaction events deterministically. */
export function createIndexedDbDraftStore(
  openDb: () => Promise<IDBDatabase> = openDatabase,
): DraftStore {
  return {
    get(slug) {
      return withStore(openDb, 'readonly', (store) => store.get(slug)) as Promise<ExamDraft | undefined>;
    },
    put(draft) {
      return withStore(openDb, 'readwrite', (store) => store.put(draft)).then(() => undefined);
    },
    remove(slug) {
      return withStore(openDb, 'readwrite', (store) => store.delete(slug)).then(() => undefined);
    },
    all() {
      return withStore(openDb, 'readonly', (store) => store.getAll()) as Promise<ExamDraft[]>;
    },
    clear() {
      return withStore(openDb, 'readwrite', (store) => store.clear()).then(() => undefined);
    },
  };
}

/**
 * User-facing message for a storage failure. Categories: quota
 * (storage full), unavailable/blocked (private browsing, blocked
 * IndexedDB, open failure), and generic. Never exposes raw exception
 * text; the original error stays identifiable to callers for logging.
 */
export function storageErrorMessage(error: unknown, action: 'save' | 'load' | 'delete'): string {
  const name = (error as { name?: unknown } | null)?.name;
  if (name === 'QuotaExceededError') {
    return 'Browser storage is full, so this could not be saved. Free some space and try again.';
  }
  if (name === 'DraftStorageBlockedError') {
    return 'Another tab may be blocking draft storage. Close or refresh the other tab, then try again.';
  }
  if (name === 'InvalidStateError' || name === 'SecurityError' || name === 'NotSupportedError'
    || (error instanceof Error && /could not be opened|unavailable/i.test(error.message))) {
    return 'Draft storage is unavailable in this browser right now. Your work stays on this page.';
  }
  if (action === 'save') return 'Draft was not saved. Your work stays on this page — try again.';
  if (action === 'delete') return 'The draft could not be deleted. It is still saved on this device.';
  return 'Drafts could not be loaded from this browser. Try again.';
}

let sharedStore: DraftStore | null = null;

/** The one store the pages share. */
export function draftStore(): DraftStore {
  sharedStore ??= createIndexedDbDraftStore();
  return sharedStore;
}
