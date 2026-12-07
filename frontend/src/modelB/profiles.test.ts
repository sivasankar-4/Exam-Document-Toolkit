import { describe, expect, it } from 'vitest';
import appscDraft from '../../../docs/appsc-group-1-2026-draft.json';
import dsssbDraft from '../../../docs/dsssb-06-2026-draft.json';
import ibpsDraft from '../../../docs/ibps-po-crp-po-mt-xvi-draft.json';
import sscDraft from '../../../docs/ssc-cgl-2026-draft.json';
import sscChslDraft from '../../../docs/ssc-chsl-2026-draft.json';
import sscCpoDraft from '../../../docs/ssc-cpo-2026-draft.json';
import sscJeDraft from '../../../docs/ssc-je-2026-draft.json';
import sscJhtDraft from '../../../docs/ssc-jht-2026-draft.json';
import sscSelectionPostDraft from '../../../docs/ssc-selection-post-phase-14-2026-draft.json';
import sscStenographerDraft from '../../../docs/ssc-stenographer-2026-draft.json';
import upscDraft from '../../../docs/upsc-cds-1-2027-draft.json';
import { EXAM_CATEGORIES, examCategoryPath } from '../pages/ExamDirectory';
import type { DocumentRule } from './api';
import {
  parsePrintedKbBounds, printedSizeRange, sizeBoundaryWarning,
  type RequirementDraftInput,
} from './draftProfile';
import { NOT_SURE, genericFormatFeedback, portalProgressKeyFor } from './genericSupport';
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
  { slug: 'ibps-po', categorySlug: 'banking', draft: ibpsDraft as unknown as RequirementDraftInput },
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
  it('registers JEE Main plus the eleven researched exams, with unique slugs', () => {
    expect(EXAM_PROFILE_ENTRIES.map((entry) => entry.slug)).toEqual([
      'jee-main', 'ssc-cgl', 'ssc-chsl', 'ssc-selection-post', 'ssc-stenographer',
      'ssc-je', 'ssc-jht', 'ssc-cpo', 'upsc-cds', 'ibps-po', 'dsssb', 'appsc-group-1',
    ]);
    expect(new Set(EXAM_PROFILE_ENTRIES.map((entry) => entry.slug)).size)
      .toBe(EXAM_PROFILE_ENTRIES.length);
    // Not wired, on purpose: NEET UG, Railways, CLAT.
    expect(profileEntryForSlug('neet-ug')).toBeUndefined();
    expect(profileEntryForSlug('clat')).toBeUndefined();
    expect(profileEntryForSlug('rrb-cen-09-2026')).toBeUndefined();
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
    expect(ruleFor(entryFor('ssc-cgl'), 'thumb-impression').preparationMethod).toBe('THUMB_IMPRESSION');
    expect(ruleFor(entryFor('ssc-stenographer'), 'thumb-impression').preparationMethod).toBe('THUMB_IMPRESSION');
    expect(ruleFor(entryFor('ssc-chsl'), 'live-photo').preparationMethod).toBe('OFFICIAL_PORTAL');
    expect(ruleFor(entryFor('ssc-cpo'), 'signature').preparationMethod).toBe('SIGNATURE');
  });
});

describe('Option B size enforcement, generalized', () => {
  it('parses the printed patterns and refuses everything else', () => {
    expect(parsePrintedKbBounds('10–200 kB')).toEqual({ min: 10, max: 200 });
    expect(parsePrintedKbBounds('10 to 20 KB')).toEqual({ min: 10, max: 20 });
    expect(parsePrintedKbBounds('20kb–50 kb')).toEqual({ min: 20, max: 50 });
    expect(parsePrintedKbBounds('20 KB – 50 KB')).toEqual({ min: 20, max: 50 });
    expect(parsePrintedKbBounds('not exceeding 500 KB')).toEqual({ min: null, max: 500 });
    expect(parsePrintedKbBounds('up to 500 KB')).toEqual({ min: null, max: 500 });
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
    expect(genericFormatFeedback(photo)).toBe('Choose one file in JPG/JPEG format.');
    const feedback = genericFormatFeedback(photo, new File(['x'], 'photo.jpg'));
    expect(feedback).not.toContain('NTA');
  });
});
