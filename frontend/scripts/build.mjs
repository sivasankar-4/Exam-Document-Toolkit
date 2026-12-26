import { build } from 'vite';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const flag = process.argv.indexOf('--outDir');
const outDir = resolve(flag < 0 ? 'dist' : process.argv[flag + 1]);
await build({ build: { outDir } });
const template = await readFile(resolve(outDir, 'index.html'), 'utf8');
await writeFile(resolve(outDir, 'shell.html'), template);
// Keep the server bundle outside the public output. Render only public, empty sessions.
const temp = await mkdtemp(resolve('node_modules/.examdocs-'));
const escape = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
try {
  await build({ build: { ssr: 'scripts/render.tsx', outDir: temp,
    rollupOptions: { output: { entryFileNames: 'render.mjs' } } } });
  const { render, pages, origin } = await import(pathToFileURL(resolve(temp, 'render.mjs')).href);
  const urls = [];
  const descriptions = new Set();
  for (const path of pages.keys()) {
    const { title, description, canonical, html } = await render(path);
    if (!html.includes('<h1') || html.includes('>Loading.') || !description ||
        descriptions.has(description) || canonical !== origin + path || title.includes('Page Not Found')) {
      throw Error('Invalid public page ' + path);
    }
    descriptions.add(description);
    const head = [
      '<title>' + escape(title) + '</title>',
      '<link rel="canonical" href="' + canonical + '" />',
      '<meta name="description" content="' + escape(description) + '" />',
      '<meta property="og:url" content="' + canonical + '" />',
      ...['property="og:', 'name="twitter:'].flatMap(prefix => [
        '<meta ' + prefix + 'title" content="' + escape(title) + '" />',
        '<meta ' + prefix + 'description" content="' + escape(description) + '" />',
      ]),
    ].join('\n    ');
    const page = template.replace(/<title>[^<]*<\/title>\s*<meta name="robots" content="noindex"\s*\/>/, () => head)
      .replace('<div id="root"></div>', () => '<div id="root">' + html + '</div>');
    if (!page.includes(html) || !page.includes(head) || page.includes('content="noindex"')) throw Error(path);
    const file = resolve(outDir, path === '/' ? 'index.html' : path.slice(1) + '.html');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, page);
    urls.push('  <url><loc>' + canonical + '</loc></url>');
  }
  await writeFile(resolve(outDir, 'sitemap.xml'), [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...urls, '</urlset>', '',
  ].join('\n'));
  console.log('Generated ' + urls.length + ' public pages and sitemap.');
} finally {
  await rm(temp, { recursive: true, force: true });
}
