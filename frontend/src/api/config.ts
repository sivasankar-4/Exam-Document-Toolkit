/**
 * Shared API base URL configuration (Milestone 1 Prompt 1).
 * Production must explicitly set VITE_API_BASE_URL to an HTTPS URL;
 * no silent localhost fallback. Development keeps localhost default.
 */
export function resolveApiBaseUrl(
  configured: string | undefined,
  isProduction: boolean,
): string {
  const value = configured?.trim();
  if (!value) {
    if (isProduction) {
      throw new Error('VITE_API_BASE_URL must be set for production builds.');
    }
    return 'http://localhost:8080/api';
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`VITE_API_BASE_URL is not a valid URL: ${value}`);
  }
  if (isProduction && url.protocol !== 'https:') {
    throw new Error('VITE_API_BASE_URL must use HTTPS in production.');
  }
  if (url.username || url.password) {
    throw new Error('VITE_API_BASE_URL must not contain credentials.');
  }
  if (url.search || url.hash) {
    throw new Error('VITE_API_BASE_URL must not contain a query string or fragment.');
  }
  const pathname = url.pathname.replace(/\/+$/, '');
  if (pathname !== '/api') {
    throw new Error('VITE_API_BASE_URL pathname must be exactly /api.');
  }
  return `${url.origin}/api`;
}

export const API_BASE_URL = resolveApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL as string | undefined,
  import.meta.env.PROD,
);
