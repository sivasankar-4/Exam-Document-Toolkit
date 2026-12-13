import { API_BASE_URL } from './config';
import type {
  Authority,
  DocumentSpec,
  ExamNotification,
  Examination,
  OfficialSource,
  Recruitment,
  RequirementDto,
} from '../types';
import { requirementToSpec } from '../types';
// The public catalogue never substitutes unverified or synthetic data.
class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}

const BASE_URL = API_BASE_URL;
const TIMEOUT_MS = 4000;

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}${path}`, { ...init, signal: controller.signal });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      throw new ApiError(res.status, body?.message ?? `Request failed (${res.status})`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// ---------- Public catalogue ----------

export function getAuthorities(): Promise<Authority[]> {
  return fetchJson('/public/authorities');
}

export function getExaminations(params?: { query?: string; category?: string; authorityId?: number }): Promise<Examination[]> {
  const qs = new URLSearchParams();
  if (params?.query) qs.set('query', params.query);
  if (params?.category) qs.set('category', params.category);
  if (params?.authorityId != null) qs.set('authorityId', String(params.authorityId));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return fetchJson(`/public/examinations${suffix}`);
}

export async function getExamination(id: number): Promise<Examination | null> {
  try {
    return await fetchJson<Examination>(`/public/examinations/${id}`);
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export function getRecruitments(examinationId: number): Promise<Recruitment[]> {
  return fetchJson(`/public/examinations/${examinationId}/recruitments`);
}

export function getNotifications(recruitmentId: number): Promise<ExamNotification[]> {
  return fetchJson(`/public/recruitments/${recruitmentId}/notifications`);
}

export function getNotification(id: number): Promise<ExamNotification> {
  return fetchJson(`/public/notifications/${id}`);
}

export function getNotificationSources(id: number): Promise<OfficialSource[]> {
  return fetchJson(`/public/notifications/${id}/sources`);
}

export async function getRequirements(notificationId: number): Promise<DocumentSpec[]> {
  const dtos = await fetchJson<RequirementDto[]>(`/public/notifications/${notificationId}/requirements`);
  return dtos.map(requirementToSpec);
}

// ---------- Admin ----------
//
// SEC-01: the admin password is sent once to POST /admin/auth/login and
// exchanged for a server-issued, expiring bearer token. Only the token
// (never the password, never a reversible encoding of it) is kept, in
// sessionStorage, so it dies with the tab and after the server-side
// expiry (8 hours by default). Logout revokes it on the server.

const ADMIN_TOKEN_KEY = 'edt-admin-token';
// Pre-SEC-01 builds stored btoa(username:password) under this key. It is
// purged on sight so an upgraded browser does not keep the old password.
const LEGACY_ADMIN_CREDS_KEY = 'edt-admin-creds';

interface StoredAdminToken {
  token: string;
  expiresAt: string;
}

function purgeLegacyCredentials(): void {
  try {
    sessionStorage.removeItem(LEGACY_ADMIN_CREDS_KEY);
  } catch {
    // Storage unavailable (private mode etc.): nothing to purge.
  }
}

function readAdminToken(): StoredAdminToken | null {
  purgeLegacyCredentials();
  try {
    const raw = sessionStorage.getItem(ADMIN_TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredAdminToken>;
    if (typeof parsed.token !== 'string' || typeof parsed.expiresAt !== 'string') {
      clearAdminToken();
      return null;
    }
    if (Date.parse(parsed.expiresAt) <= Date.now()) {
      clearAdminToken();
      return null;
    }
    return { token: parsed.token, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

export function clearAdminToken(): void {
  try {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  } catch {
    // Ignore: the token still expires server-side.
  }
  purgeLegacyCredentials();
}

export function hasAdminToken(): boolean {
  return readAdminToken() != null;
}

export function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

export function isTooManyRequests(error: unknown): boolean {
  return error instanceof ApiError && error.status === 429;
}

let unauthorizedHandler: (() => void) | null = null;

/** The admin shell registers this so a 401 (expired/revoked token) sends
 *  the user back to the login page instead of failing in place. */
export function setAdminUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

function adminHeaders(): Record<string, string> {
  const stored = readAdminToken();
  return stored
    ? { Authorization: `Bearer ${stored.token}`, 'Content-Type': 'application/json' }
    : { 'Content-Type': 'application/json' };
}

export async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(adminHeaders());
  if (init?.body instanceof FormData) headers.delete('Content-Type');
  new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    const error = new ApiError(res.status, body?.message ?? `Request failed (${res.status})`);
    if (res.status === 401) {
      clearAdminToken();
      unauthorizedHandler?.();
    }
    throw error;
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/**
 * Exchange username + password for an expiring bearer token and store
 * only the token. Throws ApiError 401 for bad credentials and 429 when
 * the server has throttled repeated failures. The password is never
 * written to web storage.
 */
export async function adminLogin(username: string, password: string): Promise<void> {
  clearAdminToken();
  const res = await fetch(`${BASE_URL}/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(res.status, body?.message ?? `Sign-in failed (${res.status})`);
  }
  const data = (await res.json()) as { token?: string; expiresAt?: string };
  if (typeof data.token !== 'string' || typeof data.expiresAt !== 'string') {
    throw new ApiError(502, 'Sign-in failed: the server did not return a session token.');
  }
  sessionStorage.setItem(
    ADMIN_TOKEN_KEY,
    JSON.stringify({ token: data.token, expiresAt: data.expiresAt } satisfies StoredAdminToken),
  );
}

/** Revoke the token on the server (best effort) and discard it locally. */
export async function adminLogout(): Promise<void> {
  try {
    if (hasAdminToken()) {
      await adminFetch('/admin/auth/logout', { method: 'POST' });
    }
  } catch {
    // Already expired/revoked or backend unreachable: local discard below
    // is what matters; the token expires server-side regardless.
  } finally {
    clearAdminToken();
  }
}

/**
 * Change the signed-in admin's password. The server revokes every
 * session (including this one), so the caller must send the user back
 * to the login page to sign in with the new password.
 */
export async function adminChangePassword(currentPassword: string, newPassword: string): Promise<void> {
  await adminFetch('/admin/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  clearAdminToken();
}
