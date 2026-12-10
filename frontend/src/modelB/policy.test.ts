import { afterEach, describe, expect, it, vi } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import type { DocumentCheck, DocumentRule, Pin } from './api';
import { buildEligibleZip, buildReadyZip, checkBound, confirmationKey, downloadReadyZip, evaluateChecklist, publicFileName, validateDocument } from './policy';

function rule(overrides: Partial<DocumentRule> = {}): DocumentRule {
  return { documentKey: 'photo', label: 'Photo', instructions: 'Synthetic test rule',
    requiredness: 'REQUIRED', fulfillment: 'TOOLKIT', preparationMethod: 'PHOTO', condition: null, checks: [], ...overrides };
}
function check(overrides: Partial<DocumentCheck> = {}): DocumentCheck {
  return { checkKey: 'size', field: 'FILE_BYTES', kind: 'MACHINE',
    enforcement: 'MANDATORY', value: { unit: 'B', min: 4, minInclusive: true }, sourceValueText: 'At least 4 bytes', evidenceKeys: [], ...overrides };
}
const photo = new Blob([new Uint8Array([255, 216, 255, 224])], { type: 'image/jpeg' });
const pin: Pin = { profileId: '31', versionId: '92',
  scope: { examSlug: 'synthetic', cycleKey: '2027', sessionKey: 'session-1', stageKey: 'application' } };
const active = { profileId: pin.profileId, requestedVersionId: pin.versionId, currentActiveVersionId: pin.versionId,
  scope: pin.scope, status: 'ACTIVE_UNCHANGED', checkedAt: '2026-12-04T07:45:19Z', message: 'Active at check time' };
function withDecoder() {
  vi.stubGlobal('createImageBitmap', async () => ({ width: 100, height: 200, close() {} }));
}
async function prepared(r = rule()) {
  withDecoder();
  const result = await validateDocument(r, photo);
  const computed = evaluateChecklist([r], {}, { [r.documentKey]: photo }, { [r.documentKey]: result }, {});
  return { r, result, computed };
}
afterEach(() => vi.unstubAllGlobals());

describe('Model B readiness', () => {
  it('uses exact byte/geometry bounds and refuses to guess unknown DPI', async () => {
    const p = await prepared(rule({ checks: [check(), check({ checkKey: 'width', field: 'WIDTH_PX',
      value: { unit: 'px', min: 100, minInclusive: true, max: 100, maxInclusive: true } }),
      check({ checkKey: 'height', field: 'HEIGHT_PX', value: { unit: 'px', max: 200, maxInclusive: false } }),
      check({ checkKey: 'dpi', field: 'DPI', value: { unit: 'dpi', min: 300, minInclusive: true } })] }));
    expect(p.result.checks).toEqual({ size: 'PASS', width: 'PASS', height: 'NEEDS_CHANGES', dpi: 'CHECK_OFFICIAL_INSTRUCTIONS' });
    expect(p.computed.ready).toBe(false);
    expect(checkBound({ unit: 'B', min: 2, minInclusive: false }, 2)).toBe('NEEDS_CHANGES');
    expect(checkBound({ unit: 'B', max: Number.MAX_SAFE_INTEGER + 1, maxInclusive: true }, 2)).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    expect(checkBound({ unit: 'B', min: 1 }, 2)).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
  });

  it('uses exact closed/open endpoints without rounding decimal size thresholds', () => {
    expect([3, 4, 5, 6, 7].map(n => checkBound({ unit: 'B', min: 4, minInclusive: true,
      max: 6, maxInclusive: true }, n))).toEqual(['NEEDS_CHANGES', 'PASS', 'PASS', 'PASS', 'NEEDS_CHANGES']);
    const lower = { unit: 'kB', min: '1.024', minInclusive: false };
    expect(checkBound(lower, 1024)).toBe('NEEDS_CHANGES');
    expect(checkBound(lower, 1025)).toBe('PASS');
    const upper = { unit: 'kB', max: '1.0005', maxInclusive: true };
    expect(checkBound(upper, 1000)).toBe('PASS');
    expect(checkBound(upper, 1001)).toBe('NEEDS_CHANGES');
    expect(checkBound({ unit: 'MB', min: '0.333333333', minInclusive: true }, 333333)).toBe('NEEDS_CHANGES');
    expect(checkBound({ unit: 'MB', min: '0.333333333', minInclusive: true }, 333334)).toBe('PASS');
    expect(checkBound({ unit: 'MB', max: '0.000001001', maxInclusive: false }, 1)).toBe('PASS');
    expect(checkBound({ unit: 'MB', max: '0.000001001', maxInclusive: false }, 2)).toBe('NEEDS_CHANGES');
  });

  it('converts reviewed decimal and binary file size units exactly, without treating KB as unambiguous', () => {
    expect(checkBound({ unit: 'kB', max: 1, maxInclusive: true }, 1000)).toBe('PASS');
    expect(checkBound({ unit: 'kB', max: 1, maxInclusive: true }, 1024)).toBe('NEEDS_CHANGES');
    expect(checkBound({ unit: 'KiB', max: 1, maxInclusive: true }, 1024)).toBe('PASS');
    expect(checkBound({ unit: 'KiB', max: 1, maxInclusive: true }, 1025)).toBe('NEEDS_CHANGES');
    expect(checkBound({ unit: 'MB', max: 1, maxInclusive: true }, 1000001)).toBe('NEEDS_CHANGES');
    expect(checkBound({ unit: 'MiB', max: 1, maxInclusive: true }, 1048576)).toBe('PASS');
    expect(checkBound({ unit: 'KB', max: 1, maxInclusive: true }, 1000)).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
  });

  it('does not guess missing values, units, unreadable dimensions, or impossible/overprecise ranges', () => {
    for (const bad of [undefined, { unit: 'B' }, { unit: 'B', min: null, minInclusive: true },
      { max: 4, maxInclusive: true }, { unit: 'GB', max: 4, maxInclusive: true },
      { unit: 'B', max: 1.1, maxInclusive: true }, { unit: 'B', max: '1.0000000001', maxInclusive: true },
      { unit: 'B', min: '4e0', minInclusive: true }, { unit: 'B', min: '4\n', minInclusive: true }, { unit: 'MB', max: '9007199254740991', maxInclusive: true },
      { unit: 'B', min: 4, minInclusive: false, max: 5, maxInclusive: false },
      { unit: 'B', min: 6, minInclusive: true, max: 4, maxInclusive: true }]) {
      expect(checkBound(bad, 4)).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    }
    expect(checkBound({ unit: 'B', min: null, max: 4, maxInclusive: true }, 4)).toBe('PASS');
    expect(checkBound({ unit: 'px', max: '100.1', maxInclusive: true }, 100, 'WIDTH_PX')).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    expect(checkBound({ unit: 'px', max: '100.0', maxInclusive: true }, 100, 'WIDTH_PX')).toBe('PASS');
    expect(checkBound({ unit: 'px', min: 100, minInclusive: true }, null, 'HEIGHT_PX')).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    expect(checkBound({ unit: 'px', min: 100, minInclusive: true }, 100.5, 'HEIGHT_PX')).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    expect(checkBound({ unit: 'dpi', min: 100, minInclusive: true }, 300, 'DPI')).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
  });

  it('reports contradictory mandatory intervals as official uncertainty and blocks ready ZIP', async () => {
    const left = check({ checkKey: 'left', value: { unit: 'B', min: 4, minInclusive: true } });
    const disjoint = check({ checkKey: 'right', value: { unit: 'B', max: 3, maxInclusive: true } });
    const bad = await prepared(rule({ checks: [left, disjoint] }));
    expect(bad.result.checks).toMatchObject({ left: 'CHECK_OFFICIAL_INSTRUCTIONS', right: 'CHECK_OFFICIAL_INSTRUCTIONS' });
    expect(bad.computed.ready).toBe(false);
    await expect(buildReadyZip(bad.computed)).rejects.toThrow('Checklist files are not ready');
    const good = await prepared(rule({ checks: [left, { ...disjoint, value: { unit: 'B', max: 4, maxInclusive: true } }] }));
    expect(good.computed.ready).toBe(true);
  });

  it('discloses missing source wording and preferred uncertainty without blocking mandatory readiness', async () => {
    const r = rule({ checks: [check(), check({ checkKey: 'preferred', enforcement: 'PREFERRED',
      sourceValueText: 'No source unit stated', value: { min: 999, minInclusive: true } })] });
    const { computed } = await prepared(r);
    expect(computed.rows[0]).toMatchObject({ status: 'CHECK_OFFICIAL_INSTRUCTIONS', mandatoryReady: true });
    expect(computed.ready).toBe(true);
    const noWording = await prepared(rule({ checks: [check({ sourceValueText: undefined })] }));
    expect(noWording.result.checks.size).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    expect(noWording.computed.ready).toBe(false);
  });

  it('treats the inspection cap and missing image decoder as toolkit limitations, not official failures', async () => {
    class TooLargeForInspection extends Blob {
      override get size() { return 21 * 1024 * 1024; }
    }
    const oversized = new TooLargeForInspection([photo], { type: photo.type });
    const r = rule({ checks: [check({ value: { unit: 'MiB', max: 24, maxInclusive: true } })] });
    const notInspected = await validateDocument(r, oversized);
    expect(notInspected.integrity).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    expect(evaluateChecklist([r], {}, { photo: oversized }, { photo: notInspected }, {}).rows[0].status)
      .toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    vi.stubGlobal('createImageBitmap', undefined);
    expect((await validateDocument(r, photo)).integrity).toBe('CHECK_OFFICIAL_INSTRUCTIONS');
    vi.stubGlobal('createImageBitmap', async () => { throw new Error('bad image data'); });
    expect((await validateDocument(r, photo)).integrity).toBe('NEEDS_CHANGES');
    expect((await validateDocument(r, new Blob())).integrity).toBe('NEEDS_CHANGES');
  });

  it('checks real PDF pages and file bytes and invalidates the old measurement when the file changes', async () => {
    const makePdf = async (pages: number) => {
      const doc = await PDFDocument.create();
      for (let n = 0; n < pages; n++) doc.addPage();
      return new Blob([Uint8Array.from(await doc.save({ addDefaultPage: false })).buffer], { type: 'application/pdf' });
    };
    const two = await makePdf(2), one = await makePdf(1);
    const r = rule({ documentKey: 'certificate', checks: [
      check({ checkKey: 'pages', field: 'PDF_PAGE_COUNT', sourceValueText: '2 pages exactly',
        value: { unit: 'pages', min: 2, minInclusive: true, max: 2, maxInclusive: true } }),
      check({ checkKey: 'pdf-size', sourceValueText: 'Do not exceed the exact byte ceiling',
        value: { unit: 'B', max: two.size, maxInclusive: true } }),
    ] });
    const valid = await validateDocument(r, two);
    expect(valid.checks).toEqual({ pages: 'PASS', 'pdf-size': 'PASS' });
    expect(evaluateChecklist([r], {}, { certificate: two }, { certificate: valid }, {}).ready).toBe(true);
    expect(evaluateChecklist([r], {}, { certificate: one }, { certificate: valid }, {}).ready).toBe(false);
    const revalidated = await validateDocument(r, one);
    expect(revalidated.checks.pages).toBe('NEEDS_CHANGES');
    expect(evaluateChecklist([r], {}, { certificate: one }, { certificate: revalidated }, {}).ready).toBe(false);
    for (const corrupt of [new Blob(['%PDF-not-a-valid-document'], { type: 'application/pdf' }), await makePdf(0)]) {
      const failure = await validateDocument(r, corrupt);
      expect(failure.integrity).toBe('NEEDS_CHANGES');
      expect(Object.values(failure.checks)).not.toContain('PASS');
      expect(evaluateChecklist([r], {}, { certificate: corrupt }, { certificate: failure }, {}).ready).toBe(false);
    }
  });

  it('checks the real format and rejects a fake renamed PNG/JPEG', async () => {
    withDecoder();
    const r = rule({ checks: [check({ checkKey: 'kind', field: 'FORMAT', value: ['image/png'] })] });
    const result = await validateDocument(r, photo);
    expect(result.checks.kind).toBe('NEEDS_CHANGES');
    const renamed = new Blob([await photo.arrayBuffer()], { type: 'image/png' });
    expect((await validateDocument(r, renamed)).integrity).toBe('NEEDS_CHANGES');
  });

  it('distinguishes confirmed checks from machine Pass and invalidates replaced files or rules', async () => {
    const r = rule({ checks: [check({ checkKey: 'background', field: 'TEXT',
      kind: 'APPLICANT_CONFIRMATION', value: 'Confirm the background.' })] });
    const { result, computed } = await prepared(r);
    expect(computed.rows[0].status).toBe('AWAITING_CONFIRMATION');
    const confirmations = { [confirmationKey('photo', 'background')]: true };
    const valid = evaluateChecklist([r], {}, { photo }, { photo: result }, confirmations);
    expect(valid.ready).toBe(true);
    expect(valid.rows[0].status).toBe('CONFIRMED');
    expect(evaluateChecklist([{ ...r }], {}, { photo }, { photo: result }, confirmations).ready).toBe(false);
    expect(evaluateChecklist([r], {}, { photo: photo.slice() }, { photo: result }, confirmations).ready).toBe(false);
  });

  it('blocks unanswered conditions, required portal capture and empty lists; unresolved specs do not permanently block (owner policy 2026-12-10)', async () => {
    const { r, result } = await prepared();
    const conditional = rule({ documentKey: 'certificate', requiredness: 'CONDITIONAL',
      condition: { questionKey: 'needs-certificate', operator: 'EQ', value: true } });
    const portal = rule({ documentKey: 'live-photo', fulfillment: 'OFFICIAL_PORTAL', preparationMethod: 'OFFICIAL_PORTAL' });
    const unresolved = rule({ documentKey: 'signature', checks: [check({ kind: 'UNRESOLVED', value: null })] });
    expect(evaluateChecklist([r, conditional], {}, { photo }, { photo: result }, {}).ready).toBe(false);
    expect(evaluateChecklist([r, conditional], { 'needs-certificate': false }, { photo }, { photo: result }, {}).ready).toBe(true);
    expect(evaluateChecklist([r, conditional], { 'needs-certificate': true }, { photo }, { photo: result }, {}).ready).toBe(false);
    expect(evaluateChecklist([r, portal], {}, { photo, 'live-photo': photo }, { photo: result }, {}).ready).toBe(false);
    expect((await validateDocument(portal, photo)).mime).toBeNull();
    const unresolvedRow = evaluateChecklist([r, unresolved], {}, { photo }, { photo: result }, {}).rows[1];
    // No file yet: needs changes, flagged technically unverified, not ready.
    expect(unresolvedRow.status).toBe('NEEDS_CHANGES');
    expect(unresolvedRow.technicalUnverified).toBe(true);
    expect(unresolvedRow.mandatoryReady).toBe(false);
    expect(evaluateChecklist([], {}, {}, {}, {}).ready).toBe(false);
  });

  it('creates a ZIP containing only valid files with safe rule-based names', async () => {
    const { r, result } = await prepared();
    const optional = rule({ documentKey: 'optional', requiredness: 'OPTIONAL',
      checks: [check({ kind: 'UNRESOLVED', value: null }),
        check({ checkKey: 'review', field: 'TEXT', kind: 'APPLICANT_CONFIRMATION', value: 'Confirm' })] });
    const optionalResult = await validateDocument(optional, photo);
    const portal = rule({ documentKey: 'optional-portal', requiredness: 'OPTIONAL',
      fulfillment: 'OFFICIAL_PORTAL', preparationMethod: 'OFFICIAL_PORTAL' });
    const ready = evaluateChecklist([r, optional, portal], {}, { photo, optional: photo, 'optional-portal': photo },
      { photo: result, optional: optionalResult }, {});
    // Unverified + unconfirmed: awaiting confirmation, excluded from the ZIP.
    expect(ready.rows[1].status).toBe('AWAITING_CONFIRMATION');
    expect(ready.rows[1].technicalUnverified).toBe(true);
    expect(ready.ready).toBe(true);
    const archive = await buildReadyZip(ready);
    const zip = await JSZip.loadAsync(await archive.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['document-photo.jpg']);
    expect(await zip.file('document-photo.jpg')!.async('uint8array')).toEqual(new Uint8Array(await photo.arrayBuffer()));
    await expect(buildReadyZip({ ...ready, eligibleFiles: [{ documentKey: '../unsafe', file: photo, mime: 'image/jpeg' }] }))
      .rejects.toThrow('Unsafe ZIP entry');
  });

  it('builds a partial ZIP from an explicit eligible list, with public names (owner, 2026-12-08)', async () => {
    const signature = new Blob([new Uint8Array([255, 216, 255, 224, 0])], { type: 'image/jpeg' });
    // No readiness gate here: a partial list builds even though other
    // required documents are missing — that is the point of the function.
    const archive = await buildEligibleZip([
      { documentKey: 'photo', file: photo, mime: 'image/jpeg' },
      { documentKey: 'signature', file: signature, mime: 'image/jpeg' },
    ], 'jee-main');
    const zip = await JSZip.loadAsync(await archive.arrayBuffer());
    expect(Object.keys(zip.files).sort()).toEqual(['jee-main-photo.jpg', 'jee-main-signature.jpg']);
    expect(await zip.file('jee-main-photo.jpg')!.async('uint8array')).toEqual(new Uint8Array(await photo.arrayBuffer()));
    // An empty list and unsafe entries are still refused.
    await expect(buildEligibleZip([], 'jee-main')).rejects.toThrow('No ready files');
    await expect(buildEligibleZip([{ documentKey: '../unsafe', file: photo, mime: 'image/jpeg' }], 'jee-main'))
      .rejects.toThrow('Unsafe ZIP entry');
    await expect(buildEligibleZip([{ documentKey: 'photo', file: photo, mime: 'image/jpeg' }], 'Bad Slug'))
      .rejects.toThrow('Unsafe ZIP entry');
    await expect(buildEligibleZip([{ documentKey: 'photo', file: new Blob([]), mime: 'image/jpeg' }], 'jee-main'))
      .rejects.toThrow('Unsafe ZIP entry');
  });

  it('names public downloads "{exam-slug}-{document-key}.{ext}" and nothing else', () => {
    expect(publicFileName('jee-main', 'photo', 'image/jpeg')).toBe('jee-main-photo.jpg');
    expect(publicFileName('ssc-cgl', 'class10-evidence', 'application/pdf')).toBe('ssc-cgl-class10-evidence.pdf');
    expect(publicFileName('jee-main', 'photo', 'text/html')).toBeNull();
    expect(publicFileName('../bad', 'photo', 'image/jpeg')).toBeNull();
    expect(publicFileName('jee-main', 'My Photo', 'image/jpeg')).toBeNull();
  });

  it('blocks the final handoff on replacement, withdrawal, offline, or changed local context', async () => {
    const { computed } = await prepared();
    const responses = [
      new Response(JSON.stringify({ ...active, status: 'REPLACED', currentActiveVersionId: '99' })),
      new Response(JSON.stringify({ ...active, status: 'WITHDRAWN', currentActiveVersionId: null })),
      new Response(JSON.stringify(active)),
    ];
    const fetch = vi.fn().mockResolvedValueOnce(responses[0]).mockResolvedValueOnce(responses[1])
      .mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(responses[2]);
    vi.stubGlobal('fetch', fetch);
    const handoff = vi.fn();
    for (const state of ['REPLACED', 'WITHDRAWN', 'STATUS_UNKNOWN']) {
      expect((await downloadReadyZip(pin, computed, handoff)).status).toBe(state);
    }
    let calls = 0;
    expect((await downloadReadyZip(pin, computed, handoff, () => ++calls === 1)).status).toBe('STATUS_UNKNOWN');
    expect(handoff).not.toHaveBeenCalled();
    expect(computed.eligibleFiles[0].file).toBe(photo);
  });

  it('rechecks after ZIP assembly, then hands off synchronously only on matching active status', async () => {
    const { computed } = await prepared();
    const reads: string[] = [];
    class ObservedBlob extends Blob {
      override async arrayBuffer() {
        reads.push('assembled');
        return super.arrayBuffer();
      }
    }
    const observed = new ObservedBlob([photo], { type: photo.type });
    const ready = { ...computed, eligibleFiles: [{ ...computed.eligibleFiles[0], file: observed }] };
    vi.stubGlobal('fetch', vi.fn().mockImplementation(() => {
      reads.push('status');
      return Promise.resolve(new Response(JSON.stringify(active)));
    }));
    const handoff = vi.fn(() => reads.push('download'));
    expect((await downloadReadyZip(pin, ready, handoff)).status).toBe('ACTIVE_UNCHANGED');
    expect(reads).toEqual(['assembled', 'status', 'download']);
    expect(handoff).toHaveBeenCalledWith(expect.any(Blob), 'exam-documents.zip');
  });
});


describe('OPTIONAL ZIP eligibility (Prompt 5 correction)', () => {
  // No current exam profile contains OPTIONAL rules; synthetic rules only.
  const optionalRule = (mandatoryMax: number) => rule({
    requiredness: 'OPTIONAL',
    checks: [
      check({ checkKey: 'format', field: 'FORMAT', value: ['image/jpeg'], sourceValueText: 'JPEG' }),
      check({ checkKey: 'size', value: { unit: 'B', min: 1, minInclusive: true, max: mandatoryMax, maxInclusive: true }, sourceValueText: 'size' }),
      check({ checkKey: 'width', field: 'WIDTH_PX', enforcement: 'PREFERRED',
        value: { unit: 'px', min: 200, minInclusive: true, max: 200, maxInclusive: true }, sourceValueText: '200 pixels (preferred)' }),
    ],
  });

  it('mandatory pass + preferred failure remains ZIP-eligible, not a blocker', async () => {
    // Stub decoder reports 100px wide; preferred width is 200px.
    const p = await prepared(optionalRule(1000));
    expect(p.result.checks.width).toBe('NEEDS_CHANGES');
    expect(p.computed.rows[0].mandatoryReady).toBe(true);
    expect(p.computed.rows[0].preferredWarning).toBe(true);
    expect(p.computed.eligibleFiles).toHaveLength(1);
    expect(p.computed.ready).toBe(true);
  });

  it('mandatory failure is not ZIP-eligible', async () => {
    const p = await prepared(optionalRule(2)); // photo blob is 4 bytes
    expect(p.result.checks.size).toBe('NEEDS_CHANGES');
    expect(p.computed.rows[0].mandatoryReady).toBe(false);
    expect(p.computed.eligibleFiles).toHaveLength(0);
  });

  it('preferred AWAITING_CONFIRMATION warns but does not block readiness', async () => {
    const r = rule({
      checks: [
        check({ checkKey: 'format', field: 'FORMAT', value: ['image/jpeg'], sourceValueText: 'JPEG' }),
        check({ checkKey: 'size', value: { unit: 'B', min: 1, minInclusive: true }, sourceValueText: 'size' }),
        check({ checkKey: 'preferred-review', field: 'TEXT', kind: 'APPLICANT_CONFIRMATION',
          enforcement: 'PREFERRED', value: 'Confirm the preferred guidance.', sourceValueText: 'Preferred guidance' }),
      ],
    });
    const p = await prepared(r);
    expect(p.computed.rows[0].checks.find((c) => c.checkKey === 'preferred-review')?.outcome)
      .toBe('AWAITING_CONFIRMATION');
    expect(p.computed.rows[0].mandatoryReady).toBe(true);
    expect(p.computed.rows[0].preferredWarning).toBe(true);
    expect(p.computed.rows[0].preferredConfirmationOutstanding).toBe(true);
    expect(p.computed.eligibleFiles).toHaveLength(1);
  });
});

describe('ZIP contents and integrity (Prompt 6)', () => {
  it('ZIP contains exactly the eligible files with safe names and identical bytes', async () => {
    const r = rule({ checks: [
      check({ checkKey: 'format', field: 'FORMAT', value: ['image/jpeg'], sourceValueText: 'JPEG' }),
      check({ checkKey: 'size', value: { unit: 'B', min: 1, minInclusive: true }, sourceValueText: 'size' }),
    ] });
    const p = await prepared(r);
    const zipBlob = await buildEligibleZip(p.computed.eligibleFiles, 'jee-main');
    const zip = await JSZip.loadAsync(await zipBlob.arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['jee-main-photo.jpg']);
    const extracted = await zip.file('jee-main-photo.jpg')!.async('uint8array');
    expect([...extracted]).toEqual([255, 216, 255, 224]);
  });

  it('empty ZIP is prevented and duplicate or unsafe entries are rejected', async () => {
    await expect(buildEligibleZip([], 'jee-main')).rejects.toThrow('No ready files');
    const entry = { documentKey: 'photo', file: photo, mime: 'image/jpeg' };
    await expect(buildEligibleZip([entry, entry], 'jee-main')).rejects.toThrow('Duplicate');
    await expect(buildEligibleZip([{ ...entry, documentKey: '../evil' }], 'jee-main'))
      .rejects.toThrow('Unsafe');
    await expect(buildEligibleZip([{ ...entry, mime: 'application/x-msdownload' }], 'jee-main'))
      .rejects.toThrow('Unsafe');
    await expect(buildEligibleZip([entry], 'Bad Slug!')).rejects.toThrow('Unsafe');
  });

  it('blocked and unconfirmed files are excluded; confirmed unverified files are included', async () => {
    // Technically unverified rule: no format/size machine checks, only a
    // mandatory applicant confirmation (Prompt 2 policy).
    const unverified = rule({
      documentKey: 'certificate',
      checks: [check({ checkKey: 'review', field: 'TEXT', kind: 'APPLICANT_CONFIRMATION',
        value: 'Confirm checked.', sourceValueText: 'review' })],
    });
    withDecoder();
    const result = await validateDocument(unverified, photo);
    const unconfirmed = evaluateChecklist([unverified], {}, { certificate: photo },
      { certificate: result }, {});
    expect(unconfirmed.eligibleFiles).toHaveLength(0);
    const confirmed = evaluateChecklist([unverified], {}, { certificate: photo },
      { certificate: result }, { [confirmationKey('certificate', 'review')]: true });
    expect(confirmed.eligibleFiles).toHaveLength(1);
    const zip = await JSZip.loadAsync(
      await (await buildEligibleZip(confirmed.eligibleFiles, 'upsc-cds')).arrayBuffer());
    expect(Object.keys(zip.files)).toEqual(['upsc-cds-certificate.jpg']);
  });
});
