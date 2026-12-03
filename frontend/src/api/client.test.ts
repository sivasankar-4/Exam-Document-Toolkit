import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  adminFetch, getAuthorities, getExamination, getExaminations, getNotification,
  getNotifications, getRecruitments, getRequirements, isNotFound,
} from './client';

afterEach(() => vi.unstubAllGlobals());

describe('verified-only catalogue transport', () => {
  it('does not replace failed catalogue requests with fake examinations or document specifications', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Offline')));
    const requests = [
      getAuthorities(), getExaminations(), getExamination(1), getRecruitments(1),
      getNotifications(1), getNotification(1), getRequirements(1),
    ];
    const outcomes = await Promise.allSettled(requests);
    expect(outcomes.map((outcome) => outcome.status)).toEqual(requests.map(() => 'rejected'));
  });

  it('distinguishes an empty catalogue from a hidden or missing notification', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response('[]'))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 })));
    await expect(getExaminations()).resolves.toEqual([]);
    await expect(getExamination(1)).resolves.toBeNull();
    const error = await getNotification(1).catch((caught: unknown) => caught);
    expect(isNotFound(error)).toBe(true);
  });

  it('leaves the multipart boundary to the browser and preserves administrator authentication', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('sessionStorage', { getItem: () => 'mock-credentials' });
    const body = new FormData();
    body.set('file', new Blob(['%PDF-test'], { type: 'application/pdf' }), 'test.pdf');
    await adminFetch('/admin/notifications/import-preview', { method: 'POST', body });
    const [, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(request.headers);
    expect(headers.has('Content-Type')).toBe(false);
    expect(headers.get('Authorization')).toBe('Basic mock-credentials');
    expect(request.body).toBe(body);
  });
});
