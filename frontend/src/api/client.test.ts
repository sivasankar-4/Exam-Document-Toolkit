import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  adminFetch, adminLogin, adminLogout, getAuthorities, getExamination, getExaminations,
  getNotification, getNotifications, getRecruitments, getRequirements, hasAdminToken,
  isNotFound, isTooManyRequests, isUnauthorized, setAdminUnauthorizedHandler,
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

  it('leaves the multipart boundary to the browser and sends the bearer token', async () => {
    const store = new Map<string, string>([
      ['edt-admin-token', JSON.stringify({ token: 'tok-123', expiresAt: new Date(Date.now() + 60_000).toISOString() })],
    ]);
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
    const body = new FormData();
    body.set('file', new Blob(['%PDF-test'], { type: 'application/pdf' }), 'test.pdf');
    await adminFetch('/admin/notifications/import-preview', { method: 'POST', body });
    const [, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(request.headers);
    expect(headers.has('Content-Type')).toBe(false);
    expect(headers.get('Authorization')).toBe('Bearer tok-123');
    expect(request.body).toBe(body);
  });
});

describe('admin token session (SEC-01)', () => {
  function stubStorage(seed: Record<string, string> = {}) {
    const store = new Map<string, string>(Object.entries(seed));
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    return store;
  }

  afterEach(() => setAdminUnauthorizedHandler(null));

  it('stores only the token after login — never the password or a btoa of it', async () => {
    const store = stubStorage({ 'edt-admin-creds': btoa('siva:old-password') });
    const expiresAt = new Date(Date.now() + 8 * 3600_000).toISOString();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ token: 'tok-abc', tokenType: 'Bearer', expiresAt, username: 'siva' })),
    );
    vi.stubGlobal('fetch', fetchMock);

    await adminLogin('siva', 'correct horse battery staple');

    const [url, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/admin/auth/login');
    expect(JSON.parse(request.body as string)).toEqual({
      username: 'siva', password: 'correct horse battery staple',
    });
    const stored = [...store.entries()];
    expect(stored).toHaveLength(1);
    expect(stored[0][0]).toBe('edt-admin-token');
    expect(stored[0][1]).toContain('tok-abc');
    expect(stored[0][1]).not.toContain('correct horse');
    expect(stored[0][1]).not.toContain(btoa('siva:correct horse battery staple'));
    expect(store.has('edt-admin-creds')).toBe(false);
    expect(hasAdminToken()).toBe(true);
  });

  it('surfaces 401 and 429 from login without storing anything', async () => {
    const store = stubStorage();
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Invalid username or password' }), { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Too many failed sign-in attempts.' }), { status: 429 })));
    const bad = await adminLogin('siva', 'wrong').catch((e: unknown) => e);
    expect(isUnauthorized(bad)).toBe(true);
    const locked = await adminLogin('siva', 'wrong').catch((e: unknown) => e);
    expect(isTooManyRequests(locked)).toBe(true);
    expect(store.size).toBe(0);
  });

  it('treats an expired stored token as signed out and purges it', () => {
    const store = stubStorage({
      'edt-admin-token': JSON.stringify({ token: 'tok-old', expiresAt: new Date(Date.now() - 1000).toISOString() }),
    });
    expect(hasAdminToken()).toBe(false);
    expect(store.has('edt-admin-token')).toBe(false);
  });

  it('on 401 from an admin call, clears the token and notifies the shell (back to login)', async () => {
    const store = stubStorage({
      'edt-admin-token': JSON.stringify({ token: 'tok-123', expiresAt: new Date(Date.now() + 60_000).toISOString() }),
    });
    const onUnauthorized = vi.fn();
    setAdminUnauthorizedHandler(onUnauthorized);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: 'Authentication required or session expired' }), { status: 401 }),
    ));
    const error = await adminFetch('/admin/notifications').catch((e: unknown) => e);
    expect(isUnauthorized(error)).toBe(true);
    expect(store.has('edt-admin-token')).toBe(false);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('logout revokes on the server and discards the token locally', async () => {
    const store = stubStorage({
      'edt-admin-token': JSON.stringify({ token: 'tok-123', expiresAt: new Date(Date.now() + 60_000).toISOString() }),
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);
    await adminLogout();
    const [url, request] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/admin/auth/logout');
    expect(new Headers(request.headers).get('Authorization')).toBe('Bearer tok-123');
    expect(store.size).toBe(0);
  });
});
