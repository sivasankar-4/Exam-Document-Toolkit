import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from './config';

describe('resolveApiBaseUrl', () => {
  it('valid HTTPS production URL', () => {
    expect(resolveApiBaseUrl('https://api.example.com/api', true))
      .toBe('https://api.example.com/api');
  });
  it('missing production URL fails', () => {
    expect(() => resolveApiBaseUrl(undefined, true)).toThrow(/must be set/);
  });
  it('empty production URL fails', () => {
    expect(() => resolveApiBaseUrl('  ', true)).toThrow(/must be set/);
  });
  it('invalid production URL fails', () => {
    expect(() => resolveApiBaseUrl('not a url', true)).toThrow(/not a valid URL/);
  });
  it('HTTP production URL rejected', () => {
    expect(() => resolveApiBaseUrl('http://api.example.com/api', true)).toThrow(/HTTPS/);
  });
  it('development localhost default', () => {
    expect(resolveApiBaseUrl(undefined, false)).toBe('http://localhost:8080/api');
  });
});

describe('resolveApiBaseUrl strict validation', () => {
  it('trailing slash normalized', () => {
    expect(resolveApiBaseUrl('https://api.example.com/api/', true))
      .toBe('https://api.example.com/api');
  });
  it('wrong pathname rejected', () => {
    expect(() => resolveApiBaseUrl('https://api.example.com/v1', true)).toThrow(/exactly \/api/);
    expect(() => resolveApiBaseUrl('https://api.example.com', true)).toThrow(/exactly \/api/);
  });
  it('embedded credentials rejected', () => {
    expect(() => resolveApiBaseUrl('https://user:pass@api.example.com/api', true))
      .toThrow(/credentials/);
  });
  it('query string and fragment rejected', () => {
    expect(() => resolveApiBaseUrl('https://api.example.com/api?x=1', true)).toThrow(/query/);
    expect(() => resolveApiBaseUrl('https://api.example.com/api#frag', true)).toThrow(/query/);
  });
});
