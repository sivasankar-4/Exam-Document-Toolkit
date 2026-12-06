import { adminFetch } from '../api/client';

const PATH = '/admin/source-settings';

export const SOURCE_TYPES = ['HTML', 'PDF', 'RSS', 'ATOM', 'API'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];
export const DEFAULT_INTERVAL_MINUTES = 1440;
export const MIN_INTERVAL_MINUTES = 60;
export const MAX_INTERVAL_MINUTES = 10080;

export interface SourceSettingsInput {
  authorityId: number;
  name: string;
  url: string;
  sourceType: SourceType;
  intervalMinutes: number;
}

export interface SourceSetting extends SourceSettingsInput {
  id: number;
  monitoringEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export function isSourceSettingsAccessDenied(error: unknown): boolean {
  return error instanceof Error && 'status' in error &&
    (error.status === 403 || error.status === 401);
}

/** The admin-only list endpoint is our capability check, not a browser-side role guess. */
export async function listSourceSettings(signal?: AbortSignal): Promise<SourceSetting[] | null> {
  try {
    return await adminFetch<SourceSetting[]>(PATH, { signal });
  } catch (error) {
    if (isSourceSettingsAccessDenied(error)) return null;
    throw error;
  }
}

export function saveSourceSettings(input: SourceSettingsInput, id?: number): Promise<SourceSetting> {
  const { authorityId, name, url, sourceType, intervalMinutes } = input;
  // Metadata updates cannot accidentally send an activation preference.
  return adminFetch<SourceSetting>(id === undefined ? PATH : `${PATH}/${id}`, {
    method: id === undefined ? 'POST' : 'PUT',
    body: JSON.stringify({ authorityId, name: name.trim(), url: url.trim(), sourceType, intervalMinutes }),
  });
}

export function setSourceActivation(id: number, enabled: boolean): Promise<SourceSetting> {
  return adminFetch<SourceSetting>(`${PATH}/${id}/activation`, {
    method: 'PUT',
    body: JSON.stringify({ enabled }),
  });
}
