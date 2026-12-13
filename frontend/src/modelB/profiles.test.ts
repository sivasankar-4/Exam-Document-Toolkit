import { afterEach, describe, expect, it, vi } from 'vitest';
import appscDraft from '../../../docs/appsc-group-1-2026-draft.json';
import dsssbDraft from '../../../docs/dsssb-06-2026-draft.json';
import ibpsClerkDraft from '../../../docs/ibps-clerk-crp-csa-xvi-draft.json';
import ibpsDraft from '../../../docs/ibps-po-crp-po-mt-xvi-draft.json';
import ibpsRrbClerkDraft from '../../../docs/ibps-rrb-clerk-crp-rrbs-xv-draft.json';
import ibpsRrbPoDraft from '../../../docs/ibps-rrb-po-crp-rrb-xv-draft.json';
import rrbAlpDraft from '../../../docs/rrb-alp-cen-01-2026-draft.json';
import sbiClerkDraft from '../../../docs/sbi-clerk-2026-draft.json';
import sbiPoDraft from '../../../docs/sbi-po-2026-draft.json';
import sscDraft from '../../../docs/ssc-cgl-2026-draft.json';
import sscChslDraft from '../../../docs/ssc-chsl-2026-draft.json';
import sscCpoDraft from '../../../docs/ssc-cpo-2026-draft.json';
import sscJeDraft from '../../../docs/ssc-je-2026-draft.json';
import sscJhtDraft from '../../../docs/ssc-jht-2026-draft.json';
import sscSelectionPostDraft from '../../../docs/ssc-selection-post-phase-14-2026-draft.json';
import sscStenographerDraft from '../../../docs/ssc-stenographer-2026-draft.json';
import upscDraft from '../../../docs/upsc-cds-1-2027-draft.json';
import upscNdaDraft from '../../../docs/upsc-nda-1-2027-draft.json';
import { EXAM_CATEGORIES, examCategoryPath } from '../pages/ExamDirectory';
import type { DocumentRule } from './api';
import {
  parsePrintedKbBounds, printedSizeRange, sizeBoundaryWarning,
  type RequirementDraftInput,
} from './draftProfile';
import { NOT_SURE, genericFormatFeedback, portalProgressKeyFor } from './genericSupport';
import {
  checkBound, confirmationKey, evaluateChecklist, technicalUnverifiedAspects, validateDocument,
} from './policy';
import { EXAM_PROFILE_ENTRIES, profileEntryForSlug, type ExamProfileEntry } from './profiles';

const WIRED: ReadonlyArray<{ slug: string; categorySlug: string; draft: RequirementDraftInput }> = [
  { slug: 'ssc-cgl', categorySlug: 'ssc', draft: sscDraft as unknown as RequirementDraftInput },
  { slug: 'ssc-chsl', categorySlug: 'ssc', draft: sscChslDraft as unknown as RequirementDraftInput },
  { slug: 'ssc-selection-post', categorySlug: 'ssc', draft: sscSelectionPostDraft as unknown as RequirementDraftInput },
  { slug: 'ssc-stenographer', categorySlug: 'ssc', draft: sscStenographerDraft as unknown as RequirementDraftInput },
  { slug: 'ssc-je', categorySlug: 'ssc', draft: sscJeDraft as unknown as RequirementDraftInput },
  { slug: 'ssc-jht', categorySlug: 'ssc', draft: sscJhtDraft as unknown as RequirementDraftInput },
  { slug: 'ssc-cpo', categorySlug: 'ssc', draft: sscCpoDraft as unknown as RequirementDraftInput },
  { slug: 'upsc-cds', categorySlug: 'upsc', draft: upscDraft as unknown as RequirementDraftInput },
  { slug: 'upsc-nda', categorySlug: 'upsc', draft: upscNdaDraft as unknown as RequirementDraftInput },
  { slug: 'ibps-po', categorySlug: 'banking', draft: ibpsDraft as unknown as RequirementDraftInput },
  { slug: 'ibps-clerk', categorySlug: 'banking', draft: ibpsClerkDraft as unknown as RequirementDraftInput },
  { slug: 'ibps-rrb-po', categorySlug: 'banking', draft: ibpsRrbPoDraft as unknown as RequirementDraftInput },
  { slug: 'ibps-rrb-clerk', categorySlug: 'banking', draft: ibpsRrbClerkDraft as unknown as RequirementDraftInput },
  { slug: 'sbi-po', categorySlug: 'banking', draft: sbiPoDraft as unknown as RequirementDraftInput },
  { slug: 'sbi-clerk', categorySlug: 'banking', draft: sbiClerkDraft as unknown as RequirementDraftInput },
  { slug: 'rrb-alp', categorySlug: 'railways', draft: rrbAlpDraft as unknown as RequirementDraftInput },
  { slug: 'dsssb', categorySlug: 'other-government-exams', draft: dsssbDraft as unknown as RequirementDraftInput },
  { slug: 'appsc-group-1', categorySlug: 'state-psc', draft: appscDraft as unknown as RequirementDraftInput },
];

function entryFor(slug: string): ExamProfileEntry {
  const entry = profileEntryForSlug(slug);
  if (!entry) throw new Error('Missing registry entry: ' + slug);
  return entry;
}

function ruleFor(entry: ExamProfileEntry, documentKey: string): DocumentRule {
  const rule = entry.profile.rules.find((candidate) => candidate.documentKey === documentKey);
  if (!rule) throw new Error('Missing rule ' + documentKey + ' in ' + entry.slug);
  return rule;
}

function sizeCheck(rule: DocumentRule) {
  return rule.checks.find((check) => check.field === 'FILE_BYTES');
}

describe('profile registry wiring (2026-12-07)', () => {
  it('registers JEE Main plus the eighteen researched exams, with unique slugs', () => {
    expect(EXAM_PROFILE_ENTRIES.map((entry) => entry.slug)).toEqual([
      'jee-main', 'ssc-cgl', 'ssc-chsl', 'ssc-selection-post', 'ssc-stenographer',
      'ssc-je', 'ssc-jht', 'ssc-cpo', 'upsc-cds', 'upsc-nda', 'ibps-po', 'ibps-clerk',
      'ibps-rrb-po', 'ibps-rrb-clerk', 'sbi-po', 'sbi-clerk', 'rrb-alp', 'dsssb', 'appsc-group-1',
    ]);
    expect(new Set(EXAM_PROFILE_ENTRIES.map((entry) => entry.slug)).size)
      .toBe(EXAM_PROFILE_ENTRIES.length);
    // Not wired, on purpose: NEET UG, CLAT, and the railway CENs whose
    // official PDFs could not be verified (NTPC, Group D, JE, CEN 09/2026).
    expect(profileEntryForSlug('neet-ug')).toBeUndefined();
    expect(profileEntryForSlug('clat')).toBeUndefined();
    expect(profileEntryForSlug('rrb-cen-09-2026')).toBeUndefined();
    expect(profileEntryForSlug('rrb-ntpc')).toBeUndefined();
  });

  it('points every entry at a real directory category (JEE Main excepted)', () => {
    const categoryPaths = new Set(EXAM_CATEGORIES.map(({ slug }) => examCategoryPath(slug)));
    for (const entry of EXAM_PROFILE_ENTRIES) {
      // Owner decision 2026-12-07: JEE Main is the one exception — JEE has a
      // single exam page and no category step (its requirements are the same
      // for every session), so its back link points at the full exam index
      // instead of a category path.
      if (entry.slug === 'jee-main') {
        expect(entry.categoryPath).toBe('/exams');
        expect(entry.categoryLabel).toBe('All examinations');
      } else {
        expect(categoryPaths.has(entry.categoryPath)).toBe(true);
      }
    }
    for (const { slug, categorySlug } of WIRED) {
      expect(entryFor(slug).categoryPath).toBe(examCategoryPath(categorySlug));
    }
  });

  it('gives every conditional rule a short condition prompt', () => {
    for (const entry of EXAM_PROFILE_ENTRIES) {
      for (const rule of entry.profile.rules) {
        if (rule.condition) {
          expect(entry.conditionPrompts[rule.condition.questionKey]).toBeTruthy();
        }
      }
    }
  });
});

describe('draft fidelity for the wired exams', () => {
  for (const { slug, draft } of WIRED) {
    it(slug + ': profile carries exactly the researched draft', () => {
      const entry = entryFor(slug);
      expect(entry.profile.scope).toEqual(draft.scope);
      expect(entry.profile.rules.map((rule) => rule.documentKey))
        .toEqual(draft.rules.map((rule) => rule.documentKey));
      expect(entry.profile.limitations.map((limitation) => limitation.issueKey))
        .toEqual(draft.issues.map((issue) => issue.issueKey));
      // Printed size wording matches the research draft word for word.
      entry.profile.rules.forEach((rule, index) => {
        const draftSize = draft.rules[index].checks.find((check) => check.field === 'FILE_BYTES');
        expect(printedSizeRange(rule)).toBe(draftSize?.sourceValueText ?? null);
      });
    });
  }

  it('derives preparation methods the API validation accepts', () => {
    expect(ruleFor(entryFor('ibps-po'), 'photo').preparationMethod).toBe('PHOTO');
    expect(ruleFor(entryFor('ibps-po'), 'signature').preparationMethod).toBe('SIGNATURE');
    expect(ruleFor(entryFor('ibps-po'), 'thumb-impression').preparationMethod).toBe('THUMB_IMPRESSION');
    expect(ruleFor(entryFor('ibps-po'), 'handwritten-declaration').preparationMethod).toBe('DECLARATION');
    expect(ruleFor(entryFor('ibps-po'), 'class10-certificate').preparationMethod).toBe('EXTERNAL_FILE');
    expect(ruleFor(entryFor('ibps-po'), 'live-photo').preparationMethod).toBe('OFFICIAL_PORTAL');
    // Banking (2026-12-07 overnight): the normalized IBPS Clerk keys must
    // resolve to the same tool methods as IBPS PO.
    for (const slug of ['ibps-clerk', 'ibps-rrb-po', 'ibps-rrb-clerk', 'sbi-po', 'sbi-clerk']) {
      expect(ruleFor(entryFor(slug), 'photo').preparationMethod).toBe('PHOTO');
      expect(ruleFor(entryFor(slug), 'signature').preparationMethod).toBe('SIGNATURE');
      expect(ruleFor(entryFor(slug), 'thumb-impression').preparationMethod).toBe('THUMB_IMPRESSION');
      expect(ruleFor(entryFor(slug), 'handwritten-declaration').preparationMethod).toBe('DECLARATION');
      expect(ruleFor(entryFor(slug), 'live-photo').preparationMethod).toBe('OFFICIAL_PORTAL');
    }
    expect(ruleFor(entryFor('ibps-clerk'), 'class10-certificate').preparationMethod).toBe('EXTERNAL_FILE');
    expect(ruleFor(entryFor('ssc-cgl'), 'thumb-impression').preparationMethod).toBe('THUMB_IMPRESSION');
    expect(ruleFor(entryFor('ssc-stenographer'), 'thumb-impression').preparationMethod).toBe('THUMB_IMPRESSION');
    expect(ruleFor(entryFor('ssc-chsl'), 'live-photo').preparationMethod).toBe('OFFICIAL_PORTAL');
    expect(ruleFor(entryFor('ssc-cpo'), 'signature').preparationMethod).toBe('SIGNATURE');
  });
});

describe('Option B size enforcement, generalized', () => {
  it('parses the printed patterns and refuses everything else', () => {
    expect(parsePrintedKbBounds('10–200 kB')).toEqual({ min: 10, max: 200, maxInclusive: true });
    expect(parsePrintedKbBounds('10 to 20 KB')).toEqual({ min: 10, max: 20, maxInclusive: true });
    expect(parsePrintedKbBounds('20kb–50 kb')).toEqual({ min: 20, max: 50, maxInclusive: true });
    expect(parsePrintedKbBounds('20 KB – 50 KB')).toEqual({ min: 20, max: 50, maxInclusive: true });
    expect(parsePrintedKbBounds('not exceeding 500 KB')).toEqual({ min: null, max: 500, maxInclusive: true });
    expect(parsePrintedKbBounds('up to 500 KB')).toEqual({ min: null, max: 500, maxInclusive: true });
    // Strict bounds (FUNC-006): exclusive maximum, also inside a sentence.
    expect(parsePrintedKbBounds('less than 400 KB')).toEqual({ min: null, max: 400, maxInclusive: false });
    expect(parsePrintedKbBounds('below 400 KB')).toEqual({ min: null, max: 400, maxInclusive: false });
    expect(parsePrintedKbBounds('under 400 KB')).toEqual({ min: null, max: 400, maxInclusive: false });
    expect(parsePrintedKbBounds('File size should be less than 400 KB.'))
      .toEqual({ min: null, max: 400, maxInclusive: false });
    // "not less than" is a minimum, never an exclusive maximum.
    expect(parsePrintedKbBounds('not less than 400 KB')).toBeNull();
    expect(parsePrintedKbBounds('Not stated in the examination notice')).toBeNull();
    expect(parsePrintedKbBounds('200 pixels (preferred)')).toBeNull();
    expect(parsePrintedKbBounds(null)).toBeNull();
  });

  it('converts printed ranges to MACHINE checks with the parsed bounds', () => {
    expect(sizeCheck(ruleFor(entryFor('ssc-cgl'), 'signature'))?.kind).toBe('MACHINE');
    expect(sizeCheck(ruleFor(entryFor('ssc-cgl'), 'signature'))?.value).toEqual({
      unit: 'kB', min: 10, max: 20, minInclusive: true, maxInclusive: true,
    });
    expect(sizeCheck(ruleFor(entryFor('ibps-po'), 'photo'))?.value).toEqual({
      unit: 'kB', min: 20, max: 50, minInclusive: true, maxInclusive: true,
    });
    expect(sizeCheck(ruleFor(entryFor('dsssb'), 'photo-identity-proof'))?.value).toEqual({
      unit: 'kB', min: 15, max: 60, minInclusive: true, maxInclusive: true,
    });
  });

  it('converts every newly wired SSC signature range the same way', () => {
    // All six SSC notices researched on 2026-12-07 print the signature in
    // JPEG/JPG at "10 to 20 KB" — the adapter must enforce exactly that.
    for (const slug of ['ssc-chsl', 'ssc-selection-post', 'ssc-stenographer', 'ssc-je', 'ssc-jht', 'ssc-cpo']) {
      const signature = ruleFor(entryFor(slug), 'signature');
      expect(printedSizeRange(signature)).toBe('10 to 20 KB');
      expect(sizeCheck(signature)?.kind).toBe('MACHINE');
      expect(sizeCheck(signature)?.value).toEqual({
        unit: 'kB', min: 10, max: 20, minInclusive: true, maxInclusive: true,
      });
    }
  });

  it('converts the banking printed ranges and certificate caps the same way', () => {
    // Every banking notification researched on 2026-12-07 prints photo
    // 20–50, signature 10–20, thumb 20–50 and declaration 50–100.
    for (const slug of ['ibps-clerk', 'ibps-rrb-po', 'ibps-rrb-clerk', 'sbi-po', 'sbi-clerk']) {
      const entry = entryFor(slug);
      expect(sizeCheck(ruleFor(entry, 'photo'))?.value).toEqual({
        unit: 'kB', min: 20, max: 50, minInclusive: true, maxInclusive: true,
      });
      expect(sizeCheck(ruleFor(entry, 'signature'))?.value).toEqual({
        unit: 'kB', min: 10, max: 20, minInclusive: true, maxInclusive: true,
      });
      expect(sizeCheck(ruleFor(entry, 'thumb-impression'))?.value).toEqual({
        unit: 'kB', min: 20, max: 50, minInclusive: true, maxInclusive: true,
      });
      expect(sizeCheck(ruleFor(entry, 'handwritten-declaration'))?.value).toEqual({
        unit: 'kB', min: 50, max: 100, minInclusive: true, maxInclusive: true,
      });
    }
    // IBPS certificate uploads carry the printed 500 KB cap as a max-only cap.
    for (const [slug, key] of [
      ['ibps-clerk', 'class10-certificate'], ['ibps-clerk', 'clause-k-ix-certificate'],
      ['ibps-rrb-po', 'class10-certificate'], ['ibps-rrb-clerk', 'class10-certificate'],
    ] as const) {
      const size = sizeCheck(ruleFor(entryFor(slug), key));
      expect(size?.kind).toBe('MACHINE');
      expect(size?.value).toEqual({ unit: 'kB', min: null, max: 500, maxInclusive: true });
    }
  });

  it('converts the RRB ALP signature range and the strict certificate bound', () => {
    // CEN 01/2026 §13.5.1 prints the signature at 30–49 KB: enforced.
    const signature = ruleFor(entryFor('rrb-alp'), 'signature');
    expect(sizeCheck(signature)?.kind).toBe('MACHINE');
    expect(sizeCheck(signature)?.value).toEqual({
      unit: 'kB', min: 30, max: 49, minInclusive: true, maxInclusive: true,
    });
    expect(ruleFor(entryFor('rrb-alp'), 'live-photo').preparationMethod).toBe('OFFICIAL_PORTAL');
    expect(ruleFor(entryFor('rrb-alp'), 'sc-st-certificate').preparationMethod).toBe('EXTERNAL_FILE');
    // §13.5.2 prints the SC/ST certificate as "less than 400 KB" — a strict
    // bound, enforced as an exclusive maximum (FUNC-006): 399,999 bytes
    // passes, 400,000 fails.
    const certificateRule = ruleFor(entryFor('rrb-alp'), 'sc-st-certificate');
    const certificate = sizeCheck(certificateRule);
    expect(certificate?.kind).toBe('MACHINE');
    expect(certificate?.value).toEqual({ unit: 'kB', min: null, max: 400, maxInclusive: false });
    expect(checkBound(certificate?.value, 399_999)).toBe('PASS');
    expect(checkBound(certificate?.value, 400_000)).toBe('NEEDS_CHANGES');
    // The notice does specify a size, so the UI must not claim otherwise.
    expect(technicalUnverifiedAspects(certificateRule)).toEqual([]);
    // Boundary warning advice respects the strict limit.
    expect(sizeBoundaryWarning(certificateRule, 399_999)).toBeNull();
    expect(sizeBoundaryWarning(certificateRule, 400_000)).toContain('399,999 bytes or less');
  });

  it('no profile leaves a numeric printed size limit UNRESOLVED (FUNC-006)', () => {
    for (const entry of EXAM_PROFILE_ENTRIES) {
      for (const rule of entry.profile.rules) {
        const size = sizeCheck(rule);
        if (size?.kind === 'UNRESOLVED') {
          expect(size.sourceValueText ?? '', `${entry.slug}/${rule.documentKey}`)
            .not.toMatch(/\d+\s*kb/i);
        }
      }
    }
  });

  it('checks banking preferred dimensions as PREFERRED guidance, never as mandatory gates', () => {
    // Final Phase 1 verification correction (2026-12-10): every banking
    // notification prints its pixel dimensions as preferred values. They
    // are measured and reported, but a mismatch must not block readiness
    // the way the mandatory format/size checks do.
    const expected: ReadonlyArray<readonly [string, number, number]> = [
      ['photo', 200, 230],
      ['signature', 140, 60],
      ['thumb-impression', 240, 240],
      ['handwritten-declaration', 800, 400],
    ];
    for (const slug of ['ibps-po', 'ibps-clerk', 'ibps-rrb-po', 'ibps-rrb-clerk', 'sbi-po', 'sbi-clerk']) {
      const entry = entryFor(slug);
      for (const [documentKey, width, height] of expected) {
        const rule = ruleFor(entry, documentKey);
        const widthCheck = rule.checks.find((check) => check.field === 'WIDTH_PX');
        const heightCheck = rule.checks.find((check) => check.field === 'HEIGHT_PX');
        expect(widthCheck?.kind).toBe('MACHINE');
        expect(widthCheck?.enforcement).toBe('PREFERRED');
        expect(widthCheck?.value).toEqual({
          unit: 'px', min: width, max: width, minInclusive: true, maxInclusive: true,
        });
        expect(heightCheck?.kind).toBe('MACHINE');
        expect(heightCheck?.enforcement).toBe('PREFERRED');
        expect(heightCheck?.value).toEqual({
          unit: 'px', min: height, max: height, minInclusive: true, maxInclusive: true,
        });
      }
    }
  });

  it('enforces the RRB ALP signature minimum dimensions as mandatory machine checks', () => {
    // CEN 01/2026 §13.5.1 prints a mandatory minimum of 140 x 60 pixels —
    // unlike the banking preferred sizes, falling below it must fail.
    const signature = ruleFor(entryFor('rrb-alp'), 'signature');
    const widthCheck = signature.checks.find((check) => check.field === 'WIDTH_PX');
    const heightCheck = signature.checks.find((check) => check.field === 'HEIGHT_PX');
    expect(widthCheck?.kind).toBe('MACHINE');
    expect(widthCheck?.enforcement).toBe('MANDATORY');
    expect(widthCheck?.value).toEqual({ unit: 'px', min: 140, minInclusive: true });
    expect(heightCheck?.kind).toBe('MACHINE');
    expect(heightCheck?.enforcement).toBe('MANDATORY');
    expect(heightCheck?.value).toEqual({ unit: 'px', min: 60, minInclusive: true });
  });

  // Behavioral regression tests for the 2026-12-10 Phase 1 corrections:
  // the data assertions above pin the check shapes; these run real files
  // through validateDocument + evaluateChecklist against the wired rules
  // so the readiness behaviour itself cannot silently regress.
  describe('dimension-check behaviour (Phase 1 corrections, 2026-12-10)', () => {
    afterEach(() => vi.unstubAllGlobals());

    function jpegOfSize(sizeBytes: number): Blob {
      const bytes = new Uint8Array(sizeBytes);
      bytes.set([255, 216, 255, 224]); // JPEG magic, as in policy.test.ts
      return new Blob([bytes], { type: 'image/jpeg' });
    }

    async function runRule(slug: string, documentKey: string,
      file: { width: number; height: number; sizeBytes: number }) {
      vi.stubGlobal('createImageBitmap', async () => ({ width: file.width, height: file.height, close() {} }));
      const rule = ruleFor(entryFor(slug), documentKey);
      const blob = jpegOfSize(file.sizeBytes);
      const result = await validateDocument(rule, blob);
      const computed = evaluateChecklist([rule], {}, { [documentKey]: blob },
        { [documentKey]: result }, { [confirmationKey(documentKey, 'document-review')]: true });
      return { result, row: computed.rows[0], eligible: computed.eligibleFiles };
    }

    it('a banking photo at non-preferred dimensions still reaches Ready', async () => {
      // IBPS prints 200 x 230 as preferred only. Before the correction the
      // UNRESOLVED mandatory dimension checks made Ready unreachable.
      const { result, row, eligible } = await runRule('ibps-po', 'photo',
        { width: 640, height: 480, sizeBytes: 30000 });
      expect(result.checks.width).toBe('NEEDS_CHANGES');
      expect(result.checks.height).toBe('NEEDS_CHANGES');
      expect(row.mandatoryReady).toBe(true);
      expect(eligible.map((file) => file.documentKey)).toEqual(['photo']);
    });

    it('a banking photo at the preferred dimensions passes the guidance checks', async () => {
      const { result, row, eligible } = await runRule('ibps-po', 'photo',
        { width: 200, height: 230, sizeBytes: 30000 });
      expect(result.checks.width).toBe('PASS');
      expect(result.checks.height).toBe('PASS');
      expect(row.status).toBe('CONFIRMED');
      expect(row.mandatoryReady).toBe(true);
      expect(eligible.map((file) => file.documentKey)).toEqual(['photo']);
    });

    it('an RRB ALP signature below the mandatory minimum cannot reach Ready', async () => {
      // CEN 01/2026 §13.5.1 minimum is 140 x 60 px: 139 wide must fail the
      // mandatory width check; exactly at the minimum must pass.
      const below = await runRule('rrb-alp', 'signature',
        { width: 139, height: 60, sizeBytes: 40000 });
      expect(below.result.checks.width).toBe('NEEDS_CHANGES');
      expect(below.row.mandatoryReady).toBe(false);
      expect(below.eligible).toEqual([]);
      const atMinimum = await runRule('rrb-alp', 'signature',
        { width: 140, height: 60, sizeBytes: 40000 });
      expect(atMinimum.result.checks.width).toBe('PASS');
      expect(atMinimum.result.checks.height).toBe('PASS');
      expect(atMinimum.row.mandatoryReady).toBe(true);
      expect(atMinimum.eligible.map((file) => file.documentKey)).toEqual(['signature']);
    });
  });

  it('converts a max-only printed limit to a MACHINE cap with min null', () => {
    const size = sizeCheck(ruleFor(entryFor('ibps-po'), 'class10-certificate'));
    expect(size?.kind).toBe('MACHINE');
    expect(size?.value).toEqual({ unit: 'kB', min: null, max: 500, maxInclusive: true });
  });

  it('leaves unparseable or absent sizes UNRESOLVED — never guessed', () => {
    // UPSC CDS prints no size at all: the check stays as researched.
    const cdsSize = sizeCheck(ruleFor(entryFor('upsc-cds'), 'photo'));
    expect(cdsSize?.kind).toBe('UNRESOLVED');
    expect(cdsSize?.value).toBeNull();
    // UPSC NDA (I) 2027 likewise prints no format or size for its photo and
    // signature uploads — both stay UNRESOLVED, never borrowed from the portal.
    for (const key of ['photo', 'signature']) {
      const ndaSize = sizeCheck(ruleFor(entryFor('upsc-nda'), key));
      expect(ndaSize?.kind).toBe('UNRESOLVED');
      expect(ndaSize?.value).toBeNull();
    }
    expect(ruleFor(entryFor('upsc-nda'), 'live-photo').preparationMethod).toBe('OFFICIAL_PORTAL');
    expect(ruleFor(entryFor('upsc-nda'), 'photo-id-details').preparationMethod).toBe('OFFICIAL_PORTAL');
    // APPSC prints no file-size check for any document.
    for (const rule of entryFor('appsc-group-1').profile.rules) {
      expect(sizeCheck(rule)).toBeUndefined();
    }
  });

  it('warns only inside the 1,000/1,024 ambiguity band', () => {
    const ibpsPhoto = ruleFor(entryFor('ibps-po'), 'photo');
    expect(sizeBoundaryWarning(ibpsPhoto, 20_100)).toContain('below the minimum');
    expect(sizeBoundaryWarning(ibpsPhoto, 30_000)).toBeNull();
    expect(sizeBoundaryWarning(ibpsPhoto, 50_500)).toContain('above the printed');
    // Max-only cap: only the upper band can warn.
    const certificate = ruleFor(entryFor('ibps-po'), 'class10-certificate');
    expect(sizeBoundaryWarning(certificate, 400_000)).toBeNull();
    expect(sizeBoundaryWarning(certificate, 500_500)).toContain('above the printed');
    // No enforced bounds, no warning.
    expect(sizeBoundaryWarning(ruleFor(entryFor('upsc-cds'), 'photo'), 10_000)).toBeNull();
  });
});

describe('generic support helpers', () => {
  it('provides the not-sure sentinel and per-exam portal progress keys', () => {
    expect(NOT_SURE).toBe('__not-sure__');
    expect(entryFor('ssc-cgl').notSureValue).toBe(NOT_SURE);
    expect(portalProgressKeyFor('ssc-cgl')('signature')).toBe('ssc-cgl-portal-progress:signature');
    expect(entryFor('ibps-po').portalProgressKey('live-photo')).toBe('ibps-po-portal-progress:live-photo');
  });

  it('gives authority-neutral format feedback', () => {
    const photo = ruleFor(entryFor('ibps-po'), 'photo');
    expect(genericFormatFeedback(photo)).toBe('Choose a JPG/JPEG file.');
    const feedback = genericFormatFeedback(photo, new File(['x'], 'photo.jpg'));
    expect(feedback).not.toContain('NTA');
  });

  it('keeps the byte-count note and acceptance limit in plain language', () => {
    const sscNote = entryFor('ssc-cgl').checksNote;
    expect(sscNote).toContain('Where a file-size range applies, we count 1 kB as 1,000 bytes — that is our checking convention, not an official acceptance rule, because the notice does not define the byte count.');
    expect(sscNote).toContain('Passing these checks does not guarantee SSC will accept the file.');
    expect(entryFor('jee-main').checksNote).toContain('we count 1 kB as 1,000 bytes — that is our checking convention, not an official acceptance rule, because the bulletin does not define the byte count.');
  });
});
