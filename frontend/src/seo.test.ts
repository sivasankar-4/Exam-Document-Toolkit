// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { metadata, origin, pages, syncMetadata } from './seo';
import { EXAM_PROFILE_META } from './modelB/profileMeta';

it('includes public pages exactly once and skips empty and private destinations', () => {
  expect(new Set(pages.values()).size).toBe(pages.size);
  for (const entry of EXAM_PROFILE_META) {
    const path = '/exams/' + entry.slug;
    expect(pages.has(path)).toBe(true);
    for (const suffix of ['/requirements', '/prepare', '/']) {
      expect(metadata(path + suffix, p => p).canonical).toBe(origin + path);
    }
  }
  for (const path of ['/drafts', '/admin', '/thank-you', '/exams/neet', '/exams/category/other-entrance-exams']) {
    expect(pages.has(path)).toBe(false);
  }
});

it('updates head tags on navigation, removes stale tags on private pages and restores them', () => {
  for (const path of ['/', '/exams/jee-main', '/tools/photo', '/drafts', '/contact']) {
    syncMetadata(path, p => p);
    const links = document.head.querySelectorAll('link[rel=canonical]');
    if (path === '/drafts') {
      expect(links).toHaveLength(0);
      expect(document.head.querySelector('meta[name=robots]')?.getAttribute('content')).toBe('noindex');
      continue;
    }
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe(origin + path);
    expect(document.head.querySelector('meta[name=robots]')).toBeNull();
    expect(document.head.querySelector('meta[name=description]')?.getAttribute('content')).toBe(pages.get(path));
    expect(document.head.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(origin + path);
  }
});
