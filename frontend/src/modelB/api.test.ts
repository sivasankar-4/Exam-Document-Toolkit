import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkPinnedStatus, getActiveProfile, getRequirements, parsePinnedStatus, type Pin } from './api';

const pin: Pin = { profileId: '9007199254740993', versionId: '92',
  scope: { examSlug: 'synthetic', cycleKey: '2027', sessionKey: 'session-1', stageKey: 'application' } };
const active = { profileId: pin.profileId, requestedVersionId: pin.versionId, currentActiveVersionId: pin.versionId,
  scope: pin.scope, status: 'ACTIVE_UNCHANGED', checkedAt: '2026-12-04T07:45:19.123456Z',
  message: 'This checklist was active at the check time.' };

afterEach(() => vi.unstubAllGlobals());

describe('Model B version status', () => {
  it('keeps reviewed numeric units, decimal precision, and original official wording in the applicant profile', async () => {
    const wording = 'At most 1.000500000 kB; check the official notice.';
    const one = { checkKey: 'size', kind: 'MACHINE', field: 'FILE_BYTES', enforcement: 'MANDATORY',
      value: { unit: 'kB', max: '1.000500000', maxInclusive: true }, sourceValueText: wording, evidenceKeys: [] };
    const two = { ...one, checkKey: 'count', field: 'PDF_PAGE_COUNT',
      value: { unit: 'pages', min: 2, minInclusive: true }, sourceValueText: 'At least 2 pages' };
    const unsupported = { ...one, checkKey: 'unresolved-size', kind: 'UNRESOLVED', value: null,
      sourceValueText: '6 KB (definition not stated)' };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      ...pin, rules: [{ documentKey: 'pdf', label: 'Certificate', requiredness: 'REQUIRED', fulfillment: 'TOOLKIT',
        preparationMethod: 'PDF', instructions: 'See the official notice.', condition: null, checks: [one, two, unsupported] }],
      sources: [], limitations: [],
    }))));
    expect((await getActiveProfile(pin.profileId)).rules[0].checks).toEqual([one, two, unsupported]);
  });

  it('accepts an exact pinned response and preserves large IDs and DB timing', () => {
    expect(parsePinnedStatus(active, pin)).toEqual(active);
  });

  it('accepts a replacement and withdrawal without repinning', () => {
    const replaced = parsePinnedStatus({ ...active, status: 'REPLACED', currentActiveVersionId: '94' }, pin);
    const withdrawn = parsePinnedStatus({ ...active, status: 'WITHDRAWN', currentActiveVersionId: null }, pin);
    expect(replaced.status).toBe('REPLACED');
    expect(replaced.requestedVersionId).toBe(pin.versionId);
    expect(withdrawn.status).toBe('WITHDRAWN');
    expect(withdrawn.requestedVersionId).toBe(pin.versionId);
  });

  it('fails closed on mismatched scope, IDs, state, time, or malformed payload', () => {
    for (const result of [
      { ...active, scope: { ...pin.scope, sessionKey: 'session-2' } },
      { ...active, profileId: '5' }, { ...active, requestedVersionId: '5' },
      { ...active, currentActiveVersionId: '5' }, { ...active, checkedAt: null },
      { ...active, checkedAt: '2026-02-30T00:00:00Z' },
      { ...active, checkedAt: '2026-12-04T07:45:19+00:00' },
      { ...active, status: 'REPLACED', currentActiveVersionId: pin.versionId },
      { ...active, status: 'WITHDRAWN', currentActiveVersionId: '23' },
      { ...active, status: 'UNSUPPORTED' }, {}, null,
    ]) {
      expect(parsePinnedStatus(result, pin)).toMatchObject({ status: 'STATUS_UNKNOWN', checkedAt: null, scope: null });
    }
  });

  it('uses an uncached anonymous request on every check and does not reuse a prior success', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(active)))
      .mockResolvedValueOnce(new Response(JSON.stringify(active), { status: 503 }))
      .mockRejectedValueOnce(new TypeError('Offline'));
    vi.stubGlobal('fetch', fetch);
    expect((await checkPinnedStatus(pin)).status).toBe('ACTIVE_UNCHANGED');
    expect((await checkPinnedStatus(pin)).status).toBe('STATUS_UNKNOWN');
    expect((await checkPinnedStatus(pin)).status).toBe('STATUS_UNKNOWN');
    expect(fetch).toHaveBeenCalledTimes(3);
    for (const [url, options] of fetch.mock.calls) {
      expect(url).toMatch(/\/public\/requirement-profiles\/9007199254740993\/versions\/92\/status$/);
      expect(options).toMatchObject({ method: 'GET', credentials: 'omit', cache: 'no-store' });
    }
  });

  it('rejects invalid JSON and signed BIGINT overflow', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('broken json'));
    vi.stubGlobal('fetch', fetch);
    expect((await checkPinnedStatus(pin)).status).toBe('STATUS_UNKNOWN');
    expect((await checkPinnedStatus({ ...pin, versionId: '9223372036854775808' })).status).toBe('STATUS_UNKNOWN');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not accept supported catalog details with empty or wrong-exam scopes', async () => {
    const metadata = { slug: 'synthetic', displayName: 'Synthetic Exam', availability: 'VERIFIED_SUPPORTED' };
    const fetch = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ ...metadata, scopes: [] })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...metadata, scopes: [{ ...pin, scope: { ...pin.scope, examSlug: 'other' } }] })));
    vi.stubGlobal('fetch', fetch);
    await expect(getRequirements('synthetic')).rejects.toMatchObject({ status: 502 });
    await expect(getRequirements('synthetic')).rejects.toMatchObject({ status: 502 });
  });
});
