import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adminFetch } from '../api/client';
import SourceSettings from './SourceSettings';
import { listSourceSettings, saveSourceSettings, setSourceActivation, type SourceSetting } from './sourceSettingsApi';

vi.mock('../api/client', () => ({ adminFetch: vi.fn() }));
const request = vi.mocked(adminFetch);
const source: SourceSetting = {
  id: 7,
  authorityId: 2,
  name: 'Official notices',
  url: 'https://authority.gov.in/notices',
  sourceType: 'HTML',
  intervalMinutes: 1440,
  monitoringEnabled: false,
  createdAt: '2026-12-04T08:00:00',
  updatedAt: '2026-12-04T08:00:00',
};

describe('admin source settings', () => {
  beforeEach(() => request.mockReset());

  it('treats the admin list response as authorization even when there are no sources', async () => {
    request.mockResolvedValueOnce([]);
    const { signal } = new AbortController();
    await expect(listSourceSettings(signal)).resolves.toEqual([]);
    expect(request).toHaveBeenCalledWith('/admin/source-settings', { signal });
  });

  it.each([401, 403])('fails closed on HTTP %d without exposing settings', async (status) => {
    request.mockRejectedValueOnce(Object.assign(new Error('Access denied'), { status }));
    await expect(listSourceSettings()).resolves.toBeNull();
  });

  it('distinguishes a server failure from a successful empty list', async () => {
    request.mockRejectedValueOnce(Object.assign(new Error('Unavailable'), { status: 503 }));
    await expect(listSourceSettings()).rejects.toThrow('Unavailable');
  });

  it('keeps create and edit payloads separate from monitoring activation', async () => {
    request.mockResolvedValue(source);
    const input = { ...source, name: ' Official notices ', monitoringEnabled: true };
    await saveSourceSettings(input);
    await saveSourceSettings(input, 7);
    const body = JSON.stringify({
      authorityId: 2, name: 'Official notices', url: source.url, sourceType: 'HTML', intervalMinutes: 1440,
    });
    expect(request).toHaveBeenNthCalledWith(1, '/admin/source-settings', { method: 'POST', body });
    expect(request).toHaveBeenNthCalledWith(2, '/admin/source-settings/7', { method: 'PUT', body });
  });

  it('uses an explicit activation endpoint for both directions', async () => {
    request.mockResolvedValue(source);
    await setSourceActivation(7, true);
    await setSourceActivation(7, false);
    expect(request).toHaveBeenNthCalledWith(1, '/admin/source-settings/7/activation', { method: 'PUT', body: '{"enabled":true}' });
    expect(request).toHaveBeenNthCalledWith(2, '/admin/source-settings/7/activation', { method: 'PUT', body: '{"enabled":false}' });
  });

  it('renders configured preferences and no outbound links or check-now controls', () => {
    const markup = renderToStaticMarkup(
      <SourceSettings settings={[source, { ...source, id: 8, name: 'PDF feed', monitoringEnabled: true }]}
        onSaved={vi.fn()} onAccessDenied={vi.fn()} />,
    );
    expect(markup).toContain('this release does not fetch or monitor any source');
    expect(markup).toContain('Enable Official notices');
    expect(markup).toContain('Disable PDF feed');
    expect(markup).toContain(source.url);
    expect(markup).not.toContain('href=');
    expect(markup).not.toContain('Check Now');
    expect(request).not.toHaveBeenCalled();
  });
});
