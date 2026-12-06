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

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8080/api';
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

const ADMIN_CREDS_KEY = 'edt-admin-creds';

export function saveAdminCredentials(username: string, password: string): void {
  sessionStorage.setItem(ADMIN_CREDS_KEY, btoa(`${username}:${password}`));
}

export function clearAdminCredentials(): void {
  sessionStorage.removeItem(ADMIN_CREDS_KEY);
}

export function hasAdminCredentials(): boolean {
  return sessionStorage.getItem(ADMIN_CREDS_KEY) != null;
}

function adminHeaders(): Record<string, string> {
  const creds = sessionStorage.getItem(ADMIN_CREDS_KEY);
  return creds ? { Authorization: `Basic ${creds}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
}

export async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(adminHeaders());
  if (init?.body instanceof FormData) headers.delete('Content-Type');
  new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(res.status, body?.message ?? `Request failed (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Verify credentials by calling an authenticated endpoint. Throws on failure. */
export async function adminLogin(username: string, password: string): Promise<void> {
  saveAdminCredentials(username, password);
  try {
    await adminFetch('/admin/notifications');
  } catch (err) {
    clearAdminCredentials();
    throw err;
  }
}
