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
import {
  DEMO_AUTHORITIES,
  DEMO_EXAMINATIONS,
  DEMO_NOTIFICATIONS,
  DEMO_RECRUITMENTS,
  DEMO_SPECS,
} from './demo';

/**
 * API client for the backend metadata API.
 *
 * If the API is unreachable, read calls fall back to clearly-labelled
 * DEMONSTRATION data (see demo.ts) and `lastCallWasDemo()` reports true so
 * the UI can show a persistent banner. Demonstration data is never an
 * official preset.
 */

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:8080/api';
const TIMEOUT_MS = 4000;

let demoMode = false;
export function lastCallWasDemo(): boolean {
  return demoMode;
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}${path}`, { ...init, signal: controller.signal });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      throw new Error(body?.message ?? `Request failed (${res.status})`);
    }
    demoMode = false;
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function readWithFallback<T>(path: string, fallback: () => T): Promise<T> {
  try {
    return await fetchJson<T>(path);
  } catch {
    demoMode = true;
    return fallback();
  }
}

// ---------- Public catalogue ----------

export function getAuthorities(): Promise<Authority[]> {
  return readWithFallback('/public/authorities', () => DEMO_AUTHORITIES);
}

export function getExaminations(params?: { query?: string; category?: string; authorityId?: number }): Promise<Examination[]> {
  const qs = new URLSearchParams();
  if (params?.query) qs.set('query', params.query);
  if (params?.category) qs.set('category', params.category);
  if (params?.authorityId != null) qs.set('authorityId', String(params.authorityId));
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  return readWithFallback(`/public/examinations${suffix}`, () => {
    let items = DEMO_EXAMINATIONS;
    if (params?.category) items = items.filter((e) => e.category === params.category);
    if (params?.authorityId != null) items = items.filter((e) => e.authorityId === params.authorityId);
    if (params?.query) {
      const q = params.query.toLowerCase();
      items = items.filter((e) => e.name.toLowerCase().includes(q) || (e.code ?? '').toLowerCase().includes(q));
    }
    return items;
  });
}

export function getExamination(id: number): Promise<Examination | null> {
  return readWithFallback(`/public/examinations/${id}`, () =>
    DEMO_EXAMINATIONS.find((e) => e.id === id) ?? (null as unknown as Examination),
  ).then((found) => found ?? null);
}

export function getRecruitments(examinationId: number): Promise<Recruitment[]> {
  return readWithFallback(`/public/examinations/${examinationId}/recruitments`, () =>
    DEMO_RECRUITMENTS.filter((r) => r.examinationId === examinationId),
  );
}

export function getNotifications(recruitmentId: number): Promise<ExamNotification[]> {
  return readWithFallback(`/public/recruitments/${recruitmentId}/notifications`, () =>
    DEMO_NOTIFICATIONS.filter((n) => n.recruitmentId === recruitmentId),
  );
}

export function getNotification(id: number): Promise<ExamNotification> {
  return readWithFallback(`/public/notifications/${id}`, () => {
    const found = DEMO_NOTIFICATIONS.find((n) => n.id === id);
    if (!found) throw new Error('Notification not found');
    return found;
  });
}

export function getNotificationSources(id: number): Promise<OfficialSource[]> {
  return readWithFallback(`/public/notifications/${id}/sources`, () => []);
}

export async function getRequirements(notificationId: number): Promise<DocumentSpec[]> {
  try {
    const dtos = await fetchJson<RequirementDto[]>(`/public/notifications/${notificationId}/requirements`);
    return dtos.map(requirementToSpec);
  } catch {
    demoMode = true;
    return DEMO_SPECS[notificationId] ?? [];
  }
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
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { ...adminHeaders(), ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message ?? `Request failed (${res.status})`);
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
