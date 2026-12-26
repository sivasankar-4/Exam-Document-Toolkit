// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import RouteError from './RouteError';

it.each([true, false])('provides recovery for a failed module, online=%s', online => {
  const connection = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online);
  const router = createMemoryRouter([{ id: 'pdf', path: '/tools/pdf', element: <div />, errorElement: <RouteError /> }], {
    initialEntries: ['/tools/pdf'],
    hydrationData: { loaderData: {}, errors: {
      pdf: new TypeError('Failed to fetch dynamically imported module: /assets/PdfTools-old.js'),
    } },
  });
  try {
    const html = renderToStaticMarkup(<RouterProvider router={router} />);
    expect(html).toContain('This tool could not load');
    expect(html).toContain(online ? 'latest version' : 'Reconnect');
    expect(html).toContain('Reload page');
    expect(html).toContain('href="/tools"');
    expect(html).not.toMatch(/Unexpected Application Error|PdfTools-old/);
  } finally {
    router.dispose();
    connection.mockRestore();
  }
});
