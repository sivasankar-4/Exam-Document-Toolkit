import { renderToPipeableStream } from 'react-dom/server';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { PassThrough } from 'node:stream';
import App, { titleForPath } from '../src/App';
import { metadata, pages, origin } from '../src/seo';

export { pages, origin };
export async function render(path: string) {
  const router = createMemoryRouter([{ path: '*', element: <App /> }], { initialEntries: [path] });
  try {
    const html = await new Promise<string>((resolve, reject) => {
      const output = new PassThrough();
      let body = '';
      output.setEncoding('utf8');
      output.on('data', chunk => { body += chunk; });
      output.on('end', () => resolve(body));
      output.on('error', reject);
      const stream = renderToPipeableStream(<RouterProvider router={router} />, {
        onAllReady() { stream.pipe(output); },
        onShellError: reject, onError: reject,
      });
    });
    return { ...metadata(path, titleForPath), html };
  } finally {
    router.dispose();
  }
}
