import { describe, expect, it } from 'vitest';
import vercelConfig from '../vercel.json';

/**
 * SEC-03 regression guard: the SPA must ship security headers from
 * vercel.json. If the API origin ever changes, connect-src below and in
 * vercel.json must change together or every API call will be blocked.
 */
describe('frontend security headers (vercel.json)', () => {
  const rules = (vercelConfig as { headers?: Array<{ source: string; headers: Array<{ key: string; value: string }> }> }).headers ?? [];
  const all = new Map<string, string>();
  for (const rule of rules) {
    expect(rule.source).toBe('/(.*)');
    for (const header of rule.headers) all.set(header.key, header.value);
  }

  it('sets a restrictive CSP that still allows the app to function', () => {
    const csp = all.get('Content-Security-Policy') ?? '';
    // No inline/eval scripts: index.html loads only the bundled module.
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("'unsafe-eval'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-inline'/);
    // React inline style attributes (progress bars, crop preview) need this.
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    // Object-URL previews/downloads and the image-processing worker.
    expect(csp).toContain("img-src 'self' data: blob:");
    expect(csp).toContain("worker-src 'self' blob:");
    // Self-hosted Inter (@fontsource-variable/inter).
    expect(csp).toContain("font-src 'self' data:");
    // The one cross-origin the SPA talks to: the API.
    expect(csp).toContain("connect-src 'self' https://exam-toolkit-backend-staging.onrender.com");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
  });

  it('sets framing, sniffing, referrer and permissions headers', () => {
    expect(all.get('X-Frame-Options')).toBe('DENY');
    expect(all.get('X-Content-Type-Options')).toBe('nosniff');
    expect(all.get('Referrer-Policy')).toBe('no-referrer');
    const permissions = all.get('Permissions-Policy') ?? '';
    for (const feature of ['camera=()', 'microphone=()', 'geolocation=()']) {
      expect(permissions).toContain(feature);
    }
  });
});
