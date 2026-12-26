import { expect, it, vi } from 'vitest';
import source from '../public/sw.js?raw';

function worker() {
  const handlers: Record<string, (event: unknown) => void> = {};
  const cache = {
    match: vi.fn(),
    delete: vi.fn().mockResolvedValue(true),
    put: vi.fn().mockResolvedValue(undefined),
  };
  const fetch = vi.fn();
  const origin = 'https://www.examdocs.app';
  const self = { location: { origin }, addEventListener: (key: string, handler: typeof handlers[string]) => { handlers[key] = handler; } };
  // Run the shipped classic worker with isolated cache and network doubles.
  new Function('self', 'caches', 'fetch', source)(self, { open: async () => cache }, fetch);
  const request = new Request(origin + '/assets/PdfTools-old.js');
  function dispatch() {
    let result: Promise<Response> | undefined;
    handlers.fetch({ request, respondWith: (value: Promise<Response>) => { result = value; } });
    return result;
  }
  return { cache, fetch, request, dispatch };
}

it('discards cached HTML and retries an HTML fallback once before caching JavaScript', async () => {
  const { cache, fetch, request, dispatch } = worker();
  const html = new Response('<html>', { headers: { 'Content-Type': 'text/html' } });
  const js = new Response('export default 1', { headers: { 'Content-Type': 'application/javascript; charset=utf-8' } });
  cache.match.mockResolvedValue(html);
  fetch.mockResolvedValueOnce(html).mockResolvedValueOnce(js);
  expect(await dispatch()).toBe(js);
  expect(cache.delete).toHaveBeenCalledWith(request);
  expect(fetch).toHaveBeenLastCalledWith(request, { cache: 'reload' });
  expect(cache.put).toHaveBeenCalledTimes(1);
  cache.match.mockResolvedValue(js);
  expect(await dispatch()).toBe(js);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('never persists an HTML fallback or loops on a missing module', async () => {
  const { cache, fetch, dispatch } = worker();
  cache.match.mockResolvedValue(undefined);
  fetch.mockResolvedValue(new Response('<html>', { headers: { 'Content-Type': 'text/html' } }));
  await dispatch();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(cache.put).not.toHaveBeenCalled();
});
