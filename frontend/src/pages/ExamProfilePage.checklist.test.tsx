// @vitest-environment jsdom
/**
 * Checklist interaction regression tests (Phase 2 Prompt 2 fixes,
 * owner policy 2026-12-10): conditional questions, N/A counts, all 19
 * profiles rendering their definitions, portal separation, and consistent
 * handling of unspecified technical requirements (D-1/D-2).
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXAM_PROFILE_ENTRIES, profileEntryForSlug, type ExamProfileEntry } from '../modelB/profiles';
import {
  evaluateChecklist, technicalUnverifiedAspects, type MachineResults,
} from '../modelB/policy';
import type { DocumentRule } from '../modelB/api';
import ExamProfilePage from './ExamProfilePage';

let container: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // jsdom's Blob has no arrayBuffer(); the validation path needs it.
  if (typeof Blob.prototype.arrayBuffer !== 'function') {
    Blob.prototype.arrayBuffer = function arrayBuffer(this: Blob) {
      return new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(this);
      });
    };
  }
  vi.stubGlobal('createImageBitmap', async () => ({ width: 413, height: 531, close() {} }));
  container = document.createElement('div');
  document.body.append(container);
});
afterEach(async () => {
  const current = root;
  root = undefined;
  if (current) await act(async () => current.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function renderEntry(entry: ExamProfileEntry) {
  const pageRoot = createRoot(container);
  root = pageRoot;
  await act(async () => {
    pageRoot.render(
      <MemoryRouter>
        <ExamProfilePage entry={entry} />
      </MemoryRouter>,
    );
  });
  await act(async () => { await Promise.resolve(); });
}

function progress(): { ready: number; total: number } {
  const match = container.textContent?.match(/(\d+) of (\d+) checklist items ready/);
  if (!match) throw new Error('progress line not found');
  return { ready: Number(match[1]), total: Number(match[2]) };
}
function cards(): HTMLElement[] {
  return [...container.querySelectorAll('article, li.card')] as HTMLElement[];
}
function cardFor(label: string): HTMLElement {
  const card = cards().find((c) => c.textContent?.includes(label));
  if (!card) throw new Error(`card not found: ${label}`);
  return card;
}
async function setSelect(select: HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  await act(async () => {
    setter.call(select, value);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
async function chooseFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 60));
    for (let i = 0; i < 100 && container.textContent?.includes('Checking your file…'); i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}
function jpegFile(name = 'photo.jpg', bytes = 30_000): File {
  const data = new Uint8Array(bytes);
  data.set([0xff, 0xd8, 0xff, 0xe0]);
  return new File([data], name, { type: 'image/jpeg' });
}

// Transcribed from the upload annexures, independently of the app's draft JSON.
// These are 1-based PDF viewer pages, not the printed page numbers.
const csa = '“I, _______ (Name of the candidate), hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required.”';
const po = '“I, __________ (Name of the candidate), hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required.”';
const rrb = '“I, __________ (Name of the candidate), hereby declare that all the information submitted by me in the application form is correct, true and valid. I will submit the supporting documents as and when required.”';
const juniorAssociate = '“I,_____________________________ (Name of the candidate), Date of Birth ___________hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required. The signature, photograph and left thumb impression is of mine”.';
const probationaryOfficer = '“I________(Name of the candidate), _______(Date of Birth) hereby declare that all the information submitted by me in the application form is correct, true and valid. I will present the supporting documents as and when required. The signature, photograph and left-hand thumb impression is of mine”.';

describe('official banking declaration annexures', () => {
  it.each([
    ['ibps-clerk', csa, 'Notification_CRP_CSA_XVI-Final.pdf', 57],
    ['ibps-po', po, 'Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf', 41],
    ['ibps-rrb-clerk', rrb, 'CRP-RRBs-XV-notification_Revised.pdf', 59],
    ['ibps-rrb-po', rrb, 'CRP-RRBs-XV-notification_Revised.pdf', 59],
    ['sbi-clerk', juniorAssociate, '935be45b-8796-77d0-0701-eecc6ba02abe', 10],
    ['sbi-po', probationaryOfficer, '1f1a9532-8a2f-6e59-08a0-616d62a497b1', 15],
  ] as const)('%s renders the prescribed text and links to its PDF page', async (slug, text, documentId, page) => {
    const entry = profileEntryForSlug(slug)!;
    await renderEntry(entry);
    const details = container.querySelector('blockquote')!.closest('details')!;
    expect(details.querySelector('blockquote')?.textContent).toBe(text);
    const links = [...details.querySelectorAll('a')].map((a) => new URL(a.href));
    const bank = slug.startsWith('sbi');
    expect(links.some((url) => url.origin === (bank ? 'https://sbi.bank.in' : 'https://www.ibps.in')
      && url.pathname.endsWith('/' + documentId) && url.hash === '#page=' + page)).toBe(true);
    if (bank) {
      expect(details.textContent).not.toContain('cannot write');
      const thumb = entry.profile.rules.find((rule) => rule.documentKey === 'thumb-impression')!;
      expect(cardFor(thumb.label).querySelector('details')?.textContent).toMatch(/right[- ](?:hand )?thumb/i);
      if (slug === 'sbi-clerk') {
        for (const source of entry.profile.sources) expect(new URL(source.url).hash).toBe('#page=10');
      }
    } else {
      const guidance = slug === 'ibps-clerk' ? details.closest('article')!.querySelector('p')! : details;
      expect(guidance.textContent).toMatch(/cannot write.*typed.*left hand thumb impression.*if not able to sign also.*below the typed declaration/i);
    }
    expect(details.textContent).not.toMatch(/write (?:the declaration )?clearly in/i);
  });
});

describe('applicant wording', () => {
  it('shows the SSC CGL disability condition once and keeps the applicable annexures and caveat', async () => {
    const entry = profileEntryForSlug('ssc-cgl')!;
    await renderEntry(entry);
    const rule = entry.profile.rules.find(r => r.documentKey === 'disability-certificate')!;
    const card = cardFor(rule.label);
    const [condition, annexures, limits] = rule.instructions!.split('\n');
    expect(card.querySelector('p')?.textContent).toBe(condition);
    expect(card.querySelector('details')?.textContent).not.toContain(condition);
    expect(card.querySelector('details li')?.textContent).toBe(annexures);
    expect(card.textContent).toContain(limits);
    expect(card.querySelector('details a[href]')).toBeTruthy();
  });
  it.each(['ssc-cgl', 'ssc-cpo', 'ssc-jht', 'ssc-chsl', 'ssc-selection-post', 'ssc-je', 'ssc-stenographer'])(
    '%s shows conflicts in the visible prompt only when the notice has both widths', async slug => {
      const entry = profileEntryForSlug(slug)!;
      await renderEntry(entry);
      const card = cardFor(entry.profile.rules.find(r => r.documentKey === 'signature')!.label);
      const prompt = card.querySelector('p')!.textContent!;
      if (['ssc-je', 'ssc-stenographer'].includes(slug)) {
        expect(prompt).toContain('about 6 × 2 cm');
        expect(prompt).not.toContain('4 × 2 cm');
      } else {
        expect(prompt).toContain('4 × 2 cm and 6 × 2 cm. Follow the SSC portal instructions.');
        expect(card.querySelector('details')?.textContent).toContain('4.0');
      }
      expect(prompt).toContain('Blurred or miniature');
      if (slug !== 'ssc-cgl') {
        expect(prompt).not.toContain('Aadhaar Based Authentication');
        expect(container.textContent).not.toContain('2026 applications closed.');
      }
      expect(card.querySelector('details a')).toBeTruthy();
    });

  it('keeps the CGL 2026 exceptions, obligations and corrected notice pages together', async () => {
    await renderEntry(profileEntryForSlug('ssc-cgl')!);
    const signature = cardFor('Scanned signature');
    const photo = cardFor('Capture your live photograph on the SSC portal');
    const notice = 'https://ssc.gov.in/api/attachment/uploads/masterData/NoticeBoards/';
    expect(container.querySelector('time[datetime="2026-06-25T23:00:00+05:30"]')?.textContent).toContain('25 June');
    expect(container.querySelector('a[href$="CGLE_Reopen_23062026.pdf"]')?.getAttribute('href')).toBe(notice + 'CGLE_Reopen_23062026.pdf');
    expect(container.textContent).toContain('2026 applications closed.');
    for (const card of [signature, photo]) {
      const visible = card.cloneNode(true) as HTMLElement;
      visible.querySelector('details')?.remove();
      expect(visible.textContent).toContain('Aadhaar Based Authentication');
      expect(card.querySelector('time')?.dateTime).toBe('2026-12-26');
      expect(card.querySelector('a[href$="#page=18"]')?.getAttribute('href')).toBe(notice + 'Notice_of_adv_cgl_2026.pdf#page=18');
    }
    expect(signature.querySelector('p')?.textContent).toMatch(/4 × 2 cm and 6 × 2 cm.*does not waive the signature upload requirement/);
    expect(signature.textContent).toMatch(/JPEG\/JPG.*10 to 20 KB/);
    expect(signature.querySelector('a[href$="#page=18"]')?.textContent).toContain('Para 9.6, printed pp. 18-19');
    expect(signature.querySelector('a[href$="#page=71"]')?.textContent).toContain('Part-II');
    expect(signature.querySelector('a[href$="#page=52"]')).toBeTruthy();
    expect(photo.textContent).toContain('Live capture is still required.');
    expect(photo.textContent).toContain('Do not photograph an existing photo.');
    expect(photo.querySelector('a[href$="#page=73"]')).toBeTruthy();
  });

  it('puts Clerk alternatives before confirmation and retains dimensions and eligibility', async () => {
    await renderEntry(profileEntryForSlug('ibps-clerk')!);
    const thumb = cardFor('Left thumb impression');
    const prompt = thumb.querySelector('p')!;
    expect(prompt.textContent).toMatch(/right thumb.*left-hand finger.*right-hand finger.*left toe.*specify the finger/i);
    expect(prompt.compareDocumentPosition(thumb.querySelector('input[type=checkbox]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(thumb.querySelector('details')?.textContent).toContain('240 x 240');
    expect(thumb.querySelector('details')?.textContent).not.toContain('left toe');
    expect(cardFor('Disability certificate (Clause K(ix) / Appendix I)').querySelector('details')?.textContent).toContain('competent medical authority');
  });

  it('keeps ALP certificate limits, signature citation and placement rules', async () => {
    const entry = profileEntryForSlug('rrb-alp')!;
    await renderEntry(entry);
    const card = (key: string) => cardFor(entry.profile.rules.find(r => r.documentKey === key)!.label);
    expect(card('sc-st-certificate').querySelector('p')?.textContent).toContain('clear, legible PDF scan under 400 KB');
    expect(card('sc-st-certificate').textContent).toContain('Are you an SC/ST candidate requesting a free train travel pass?');
    expect(card('signature').querySelector('details')?.textContent).toMatch(/35 x 20 mm.*para 13.5.1/i);
    const annex = card('photo-mismatch-annexure');
    await setSelect(annex.querySelector('select')!, 'yes');
    expect(annex.querySelector('details')?.textContent).toMatch(/must not be filled manually.*without covering the face/);
    expect(annex.querySelector('details')?.textContent).not.toContain('states no file format');
  });

  it('shows the IBPS PO range once after upload with consistent KB units', async () => {
    const entry = profileEntryForSlug('ibps-po')!;
    await renderEntry(entry);
    const photo = cardFor(entry.profile.rules.find(r => r.documentKey === 'photo')!.label);
    await chooseFile(photo.querySelector('input[type=file]')!, jpegFile());
    expect(photo.textContent?.match(/20 KB\s*–\s*50 KB/g)).toHaveLength(1);
    expect(photo.textContent).toContain('30.0 KB');
    expect(photo.textContent).not.toMatch(/\dkb|\d [kK]b\b|\d kB\b/);
    expect(photo.querySelector('details')?.textContent).toContain('File size');
  });

  it.each(['ibps-rrb-clerk', 'ibps-rrb-po'])('%s gives short titles and complete eligibility', async slug => {
    await renderEntry(profileEntryForSlug(slug)!);
    expect(cardFor('Benchmark disability certificate or UDID card').querySelector('details')?.textContent).toContain('District Medical Board');
    const writing = cardFor('Certificate for difficulty writing');
    expect(writing.querySelector('p')?.textContent).toContain('Section 2(s)');
    expect(writing.querySelector('details')?.textContent).toMatch(/Appendix I.*500 KB/);
  });

  it.each(['ssc-selection-post', 'ssc-jht', 'ssc-stenographer'])('%s keeps the thumb prompt and limitation once', async slug => {
    const entry = profileEntryForSlug(slug)!;
    await renderEntry(entry);
    const card = cardFor('Thumb impression');
    expect(card.querySelector('p')?.textContent).toContain('PwD(VH)');
    expect(card.textContent).toContain('instead of a signature');
    await setSelect(card.querySelector('select')!, 'yes');
    expect(card.textContent?.match(/separate file format/gi)).toHaveLength(1);
    expect(card.textContent).toContain('The toolkit cannot check these limits.');
    expect(card.querySelector('details')?.textContent).not.toMatch(/PwD\(VH\) candidates|separate file format/i);
    expect(card.querySelector('details a')).toBeTruthy();
  });
});

describe('all 19 profiles render their defined requirements', () => {
  it('registry holds exactly 19 profiles', () => {
    expect(EXAM_PROFILE_ENTRIES).toHaveLength(19);
  });
  for (const entry of EXAM_PROFILE_ENTRIES) {
    it(`${entry.slug}: every rule rendered, portal never an upload`, async () => {
      await renderEntry(entry);
      expect(cards()).toHaveLength(entry.profile.rules.length);
      for (const rule of entry.profile.rules) {
        const shortTitles: Record<string, string> = {
          'ssc-cgl/thumb-impression': 'Thumb impression',
          'ssc-selection-post/thumb-impression': 'Thumb impression',
          'ssc-jht/thumb-impression': 'Thumb impression',
          'ssc-stenographer/thumb-impression': 'Thumb impression',
          'upsc-nda/signature': 'Signature sheet',
          'upsc-nda/photo-id-details': 'Photo ID details',
          'upsc-cds/photo-id-details': 'Photo ID details',
          'dsssb/photo-identity-proof': 'Scanned photo identity proof',
          'appsc-group-1/disability-percentage-certificate': 'Certificate of disability percentage',
        };
        const card = cardFor(shortTitles[entry.slug + '/' + rule.documentKey] ?? rule.label);
        if (entry.slug.startsWith('ibps-rrb-') && rule.documentKey === 'class10-certificate') {
          expect(card.querySelector('p')?.textContent).toContain('A4 PDF. IBPS states no minimum file size.');
          expect(card.textContent?.split('Details')[0].match(/500 KB/g)).toHaveLength(1);
        }
        if (rule.fulfillment === 'OFFICIAL_PORTAL') {
          expect(card.querySelector('input[type="file"]')).toBeNull();
        }
        if (rule.requiredness === 'REQUIRED' && rule.fulfillment !== 'OFFICIAL_PORTAL') {
          expect(card.querySelector('input[type="file"]')).toBeTruthy();
          if (entry.authorityName === 'UPSC') {
            expect(card.textContent).toContain('The notice does not specify format, file size or dimensions.');
            expect(card.textContent).toContain('UPSC portal');
            expect(card.textContent).not.toContain('Size limits filled in');
          } else if (/^(ibps|sbi)-/.test(entry.slug) && rule.documentKey === 'photo') {
            const summary = card.querySelector('p')!.textContent!;
            expect(summary).toContain('recent passport-style colour photo against a light, preferably white background');
            expect(summary).not.toContain('4.5');
            expect(card.querySelector('details li')?.textContent).toBe('Use a 4.5 × 3.5 cm photo.');
            for (const line of rule.instructions!.split('\n').slice(1)) {
              expect(card.querySelector('details')?.textContent).toContain(line);
            }
            expect(card.textContent).toContain('JPG/JPEG · 20 KB – 50 KB');
          } else if (rule.instructions) {
            expect(card.textContent).toContain(rule.instructions.split('\n')[0].slice(0, 60));
          }
          expect(card.textContent).not.toContain('I confirm: Confirm');
          const tool = card.querySelector<HTMLAnchorElement>('a[href^="/tools/"]');
          if (tool && entry.slug.startsWith('ibps-')) {
            const params = new URL(tool.href).searchParams;
            expect(tool.target).toBe('_blank');
            if (['PHOTO', 'SIGNATURE'].includes(rule.preparationMethod)) {
              expect(tool.parentElement!.textContent).toBe(tool.textContent);
              expect(params.has('minKb') && params.has('maxKb')).toBe(true);
            } else {
              expect(tool.parentElement!.textContent).toContain('Opens in a new tab.');
              expect(tool.parentElement!.textContent!.includes('Size limits filled in.')).toBe(params.has('minKb') && params.has('maxKb'));
            }
          } else {
            expect(card.textContent).not.toContain('Size limits filled in.');
          }
          expect(card.querySelector('details')?.textContent).not.toContain('Opens in a new tab.');
          if (rule.documentKey === 'handwritten-declaration') {
            const declaration = card.querySelector('blockquote')?.textContent;
            expect(declaration).toContain('hereby declare');
            expect(rule.instructions).toContain(declaration);
          }
          if (entry.slug === 'ssc-cgl' && rule.documentKey === 'signature') {
            expect(card.querySelector('label:has(input[type="checkbox"])')?.textContent).toContain('I confirm this is my legible signature.');
            expect(card.textContent).toContain('4 × 2 cm and 6 × 2 cm');
          }
        }
        if (rule.requiredness === 'CONDITIONAL') {
          expect(card.querySelector('input[type="file"]')).toBeNull();
          expect(card.textContent).not.toContain('Answer the question first.');
        }
      }
      const questions = new Set(
        entry.profile.rules.map((r) => r.condition?.questionKey).filter(Boolean),
      );
      expect(container.querySelectorAll('select')).toHaveLength(questions.size);
      expect(progress().total).toBe(entry.profile.rules.length);
    });
  }
});

describe('conditional questions: unanswered, applies, N/A, not sure, change, clear', () => {
  for (const entry of EXAM_PROFILE_ENTRIES) {
    const conditional = entry.profile.rules.filter((r) => r.requiredness === 'CONDITIONAL');
    if (!conditional.length) continue;
    it(`${entry.slug}: full answer cycle updates checklist and totals`, async () => {
      await renderEntry(entry);
      const initial = progress();
      const selects = [...container.querySelectorAll('select')] as HTMLSelectElement[];
      for (const select of selects) {
        await setSelect(select, 'not-sure');
        expect(container.textContent).not.toContain('Answer the question first.');
        expect(progress().total).toBe(entry.profile.rules.length);
        await setSelect(select, 'yes');
        await setSelect(select, 'no');
        expect(container.textContent).toMatch(/Doesn.t apply to you/);
        await setSelect(select, 'yes');
        expect(container.textContent).not.toMatch(/Doesn.t apply to you — nothing to prepare/);
      }
      // An affirmative answer replaces one document only for the configured alternative.
      expect(progress().total).toBe(entry.profile.rules.length - (entry.slug === 'ssc-cgl' ? 1 : 0));
      // N/A on everything: conditional items leave the total.
      for (const select of [...container.querySelectorAll('select')] as HTMLSelectElement[]) {
        await setSelect(select, 'no');
      }
      expect(progress().total).toBe(entry.profile.rules.length - conditional.length);
      for (const rule of conditional) {
        if (!rule.instructions) continue;
        expect(cards().some((card) => rule.instructions!.split('\n').every((line) => card.querySelector('details')?.textContent?.includes(line)))).toBe(true);
      }
      // Clearing restores the initial unanswered state exactly.
      for (const select of [...container.querySelectorAll('select')] as HTMLSelectElement[]) {
        await setSelect(select, '');
      }
      expect(progress()).toEqual(initial);
      expect(container.textContent).not.toContain('Answer the question first.');
    });
  }
});

describe('D-1: unspecified technical requirements, one consistent policy', () => {
  it('every technically unverified rule in the 19 profiles requires explicit official-instructions confirmation', () => {
    let exercised = 0;
    for (const entry of EXAM_PROFILE_ENTRIES) {
      for (const rule of entry.profile.rules) {
        if (!technicalUnverifiedAspects(rule).length) continue;
        exercised++;
        const confirmations = rule.checks.filter(
          (c) => c.kind === 'APPLICANT_CONFIRMATION' && c.enforcement === 'MANDATORY',
        );
        expect(confirmations.length, `${entry.slug}/${rule.documentKey}`).toBeGreaterThan(0);
        expect(
          confirmations.some((c) => typeof c.value === 'string'
            && c.value.includes('checked the official instructions')),
          `${entry.slug}/${rule.documentKey} confirmation wording`,
        ).toBe(true);
      }
    }
    // UPSC x4, RRB ALP x1 (SC/ST certificate size now enforced, FUNC-006),
    // SSC x10, DSSSB x2, APPSC x3.
    expect(exercised).toBe(20);
  });

  it('UPSC photo: disclosure shown, no resize-to-target wording (D-2)', async () => {
    await renderEntry(profileEntryForSlug('upsc-cds')!);
    const card = cardFor('Photograph');
    expect(card.textContent).toContain(
      'The notice does not specify format, file size or dimensions.',
    );
    expect(card.textContent).toContain('The toolkit cannot verify format or file size');
    expect(card.textContent).not.toContain('Resize your photo here');
    expect(card.textContent).toContain('Check the official UPSC portal instructions.');
    expect(card.textContent).not.toContain('Size limits filled in.');
    expect(card.textContent).not.toContain('Not stated in the examination notice');
    // Photo Resizer stays available without implying a validated target.
    expect(card.textContent).toContain('Open Photo Resizer');
  });

  it('UPSC photo: readable file + confirmation reaches ready, marked not verified', async () => {
    await renderEntry(profileEntryForSlug('upsc-cds')!);
    const card = cardFor('Photograph');
    const input = card.querySelector('input[type="file"]') as HTMLInputElement;
    await chooseFile(input, jpegFile());
    // Not ready before explicit confirmation.
    expect(progress().ready).toBe(0);
    const box = card.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    expect(progress().ready).toBe(1);
    expect(card.textContent).toContain(
      'Ready — technical compliance not verified by this toolkit.',
    );
    expect(card.textContent).not.toContain('Ready. Technical');
  });

  it('DSSSB photo: same policy as UPSC (previously inconsistent)', async () => {
    await renderEntry(profileEntryForSlug('dsssb')!);
    const entry = profileEntryForSlug('dsssb')!;
    const photoRule = entry.profile.rules.find((r) => r.documentKey === 'photo')!;
    const card = cardFor(photoRule.label);
    expect(card.textContent).toContain('The toolkit cannot verify format or file size');
    const input = card.querySelector('input[type="file"]') as HTMLInputElement;
    await chooseFile(input, jpegFile());
    const box = card.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    expect(card.textContent).toContain(
      'Ready — technical compliance not verified by this toolkit.',
    );
  });

  it('policy: unverified + readable + confirmed is ready and ZIP-eligible; unconfirmed is not', () => {
    for (const slug of ['upsc-cds', 'upsc-nda', 'rrb-alp', 'dsssb', 'appsc-group-1', 'ssc-cgl']) {
      const entry = profileEntryForSlug(slug)!;
      for (const rule of entry.profile.rules) {
        if (!technicalUnverifiedAspects(rule).length) continue;
        const file = new Blob(['x']);
        const outcomes: Record<string, string> = {};
        const confirmations: Record<string, boolean> = {};
        for (const check of rule.checks) {
          outcomes[check.checkKey] = check.kind === 'APPLICANT_CONFIRMATION' ? 'CONFIRMED' : 'PASS';
          if (check.kind === 'APPLICANT_CONFIRMATION') {
            confirmations[`${rule.documentKey}:${check.checkKey}`] = true;
          }
        }
        const validation: MachineResults = {
          file, rule, mime: 'image/jpeg', integrity: 'PASS',
          checks: outcomes as MachineResults['checks'],
        };
        const answers = rule.condition
          ? { [rule.condition.questionKey]: rule.condition.value } : {};
        const confirmed = evaluateChecklist(
          [rule], answers, { [rule.documentKey]: file },
          { [rule.documentKey]: validation }, confirmations,
        );
        expect(confirmed.rows[0].technicalUnverified, `${slug}/${rule.documentKey}`).toBe(true);
        expect(confirmed.rows[0].mandatoryReady, `${slug}/${rule.documentKey}`).toBe(true);
        expect(confirmed.eligibleFiles).toHaveLength(1);

        const unconfirmed = evaluateChecklist(
          [rule], answers, { [rule.documentKey]: file },
          { [rule.documentKey]: validation }, {},
        );
        expect(unconfirmed.rows[0].mandatoryReady, `${slug}/${rule.documentKey} unconfirmed`).toBe(false);
        expect(unconfirmed.eligibleFiles).toHaveLength(0);
      }
    }
  });
});

describe('specified mandatory and preferred checks keep their behaviour', () => {
  it('a genuinely failing mandatory check still blocks readiness', async () => {
    await renderEntry(profileEntryForSlug('jee-main')!);
    const entry = profileEntryForSlug('jee-main')!;
    const photoRule = entry.profile.rules.find((r) => r.documentKey === 'photo')!;
    const card = cardFor(photoRule.label);
    const input = card.querySelector('input[type="file"]') as HTMLInputElement;
    // 5 kB is below the printed 10–200 kB mandatory range.
    await chooseFile(input, jpegFile('photo.jpg', 5_000));
    const box = card.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
    if (box) await act(async () => { box.click(); });
    expect(progress().ready).toBe(0);
    expect(card.textContent).toMatch(/Needs changes/);
  });

  it('preferred failures never block readiness or ZIP eligibility (banking)', () => {
    let exercised = 0;
    for (const entry of EXAM_PROFILE_ENTRIES) {
      for (const rule of entry.profile.rules) {
        if (rule.fulfillment === 'OFFICIAL_PORTAL') continue;
        if (!rule.checks.some((c) => c.enforcement === 'PREFERRED')) continue;
        const file = new Blob(['x']);
        const outcomes: Record<string, string> = {};
        const confirmations: Record<string, boolean> = {};
        for (const check of rule.checks) {
          outcomes[check.checkKey] = check.enforcement === 'PREFERRED' ? 'NEEDS_CHANGES'
            : check.kind === 'APPLICANT_CONFIRMATION' ? 'CONFIRMED' : 'PASS';
          if (check.kind === 'APPLICANT_CONFIRMATION') {
            confirmations[`${rule.documentKey}:${check.checkKey}`] = true;
          }
        }
        const validation: MachineResults = {
          file, rule, mime: 'image/jpeg', integrity: 'PASS',
          checks: outcomes as MachineResults['checks'],
        };
        const answers = rule.condition
          ? { [rule.condition.questionKey]: rule.condition.value } : {};
        const result = evaluateChecklist(
          [rule], answers, { [rule.documentKey]: file },
          { [rule.documentKey]: validation }, confirmations,
        );
        expect(result.rows[0].mandatoryReady, `${entry.slug}/${rule.documentKey}`).toBe(true);
        expect(result.eligibleFiles, `${entry.slug}/${rule.documentKey}`).toHaveLength(1);
        exercised++;
      }
    }
    expect(exercised).toBe(24);
  });

  it('portal steps: ticking updates ready count, never a file upload', async () => {
    await renderEntry(profileEntryForSlug('ssc-cpo')!);
    const entry = profileEntryForSlug('ssc-cpo')!;
    const portal = entry.profile.rules.find((r) => r.fulfillment === 'OFFICIAL_PORTAL')!;
    const card = cardFor(portal.label);
    expect(card.querySelector('input[type="file"]')).toBeNull();
    const before = progress();
    const box = card.querySelector('input[type="checkbox"]') as HTMLInputElement;
    await act(async () => { box.click(); });
    expect(progress().ready).toBe(before.ready + 1);
    await act(async () => { box.click(); });
    expect(progress()).toEqual(before);
  });
});

// Referenced so the DocumentRule type import stays honest if helpers change.
export type { DocumentRule };

it('keeps SSC CGL limits and the alternative visible with the full signature upload rules on narrow screens', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  await renderEntry(profileEntryForSlug('ssc-cgl')!);
  const card = container.querySelector('article')!;
  expect(card.querySelector('dl')?.textContent).toContain('FormatJPEG/JPG');
  expect(card.querySelector('dl')?.textContent).toContain('File size10 to 20 KB');
  const details = card.querySelector('details')!;
  expect(details.open).toBe(false);
  expect(details.querySelector('summary')?.textContent).toBe('Signature upload rules');
  expect(details.textContent).toMatch(/Para 9\.6 says about 6\.0 cm x 2\.0 cm.*Annexure-IV Part-II says about 4\.0 cm x 2\.0 cm/);
  expect(details.textContent).toMatch(/Blurred or miniature signatures.*unless you submitted through Aadhaar Based Authentication/);
  expect(details.textContent).toContain('This exception does not waive the signature upload requirement.');
  expect(details.querySelector('a[href$="#page=18"]')?.textContent).toContain('Para 9.6');
  expect(details.querySelector('a[href$="#page=71"]')).toBeTruthy();
  const visible = card.cloneNode(true) as HTMLElement;
  visible.querySelector('details')!.remove();
  expect(visible.textContent).not.toMatch(/Aadhaar Based Authentication|6\.0 cm|4\.0 cm/);
  expect(visible.textContent).toMatch(/Required.*JPEG\/JPG.*10 to 20 KB.*PwD\(VH\)/);
  expect(card.querySelector('input[type=checkbox]')).toBeNull();
  expect(card.querySelector('input, a')?.tagName).toBe('INPUT');
  expect(card.querySelector('details')?.previousElementSibling?.textContent).toContain('Choose signature');
  expect([...container.querySelectorAll('details')].some(d => d.textContent?.includes('ZIP'))).toBe(true);
  expect(card.querySelectorAll('input[type=file]')).toHaveLength(1);
  const alternative = card.querySelector<HTMLButtonElement>('button')!;
  expect(alternative.textContent).toContain('PwD(VH)');
  expect(card.querySelector('details')?.textContent).not.toContain('Thumb impression option');
  expect(card.querySelector('input')!.compareDocumentPosition(card.querySelector('a[target="_blank"]')!)
    & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  alternative.click();
  const choice = container.querySelector<HTMLSelectElement>('#question-thumb-impression-applies')!;
  expect(document.activeElement).toBe(choice);
  expect(choice.value).toBe('');
  await setSelect(choice, 'yes');
  expect(card.querySelector('input[type=file]')).toBeNull();
  expect(container.querySelector('#exam-file-thumb-impression')).toBeTruthy();
  expect(choice.closest('article')?.querySelector('summary')?.textContent).toBe('Thumb impression upload rules');
  await setSelect(choice, 'no');
  expect(card.querySelector('input[type=file]')).toBeTruthy();
});

it('keeps the actual bank declaration and exception before choosing the mobile upload', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  await renderEntry(profileEntryForSlug('ibps-po')!);
  const quote = container.querySelector('blockquote')!;
  expect(quote.textContent).toBe(po);
  expect(quote.closest('details')).toBeNull();
  const card = quote.closest('article')!;
  expect(card.querySelector('summary')?.textContent).toBe('Declaration upload rules');
  expect(card.querySelector('details')?.textContent).toContain('800 x 400 pixels at 200 DPI (preferred)');
  expect(card.textContent?.match(/800 x 400 pixels/g)).toHaveLength(1);
  const thumb = container.querySelector('#exam-file-thumb-impression')!.closest('article')!;
  expect(thumb.querySelector('details')?.textContent).toContain('240 x 240 pixels at 200 DPI (preferred)');
  expect(thumb.textContent).toContain('If the left thumb is missing, use the right thumb.');
  expect(card.textContent).toMatch(/cannot write.*typed.*left hand thumb impression/i);
  expect(quote.compareDocumentPosition(card.querySelector('input[type=file]')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

it('keeps mandatory RRB scan minima visible before expanding the signature placement rules', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  await renderEntry(profileEntryForSlug('rrb-alp')!);
  const card = container.querySelector('#exam-file-signature')!.closest('article')!.cloneNode(true) as HTMLElement;
  const rules = card.querySelector('details')!;
  expect(rules.querySelector('summary')?.textContent).toBe('Signature upload rules');
  expect(rules.textContent).toContain('35 x 20 mm');
  rules.remove();
  expect(card.textContent).toContain('Minimum 140 × 60 px · Minimum 100 DPI');
  expect(card.textContent).not.toContain('35 x 20 mm');
});
