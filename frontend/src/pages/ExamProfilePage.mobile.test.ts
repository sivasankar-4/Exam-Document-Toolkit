import { describe, expect, it } from 'vitest';
import { requirednessLabel, summarizeInstructions } from './ExamProfilePage';
import type { DocumentRule } from '../modelB/api';

const rule = (requiredness: DocumentRule['requiredness']) => ({ requiredness }) as DocumentRule;

describe('mobile requirement summaries', () => {
  it('shows short instructions in full', () => {
    expect(summarizeInstructions('Upload a recent photo.')).toEqual({ summary: 'Upload a recent photo.', truncated: false });
  });
  it('summarises long instructions to first sentence, full text deferred to Details', () => {
    const long = 'Upload a recent passport size colour photograph. ' + 'Extra official wording. '.repeat(20);
    const r = summarizeInstructions(long);
    expect(r.truncated).toBe(true);
    expect(r.summary).toBe('Upload a recent passport size colour photograph.');
  });
  it('cuts at word boundary when first sentence is too long', () => {
    const r = summarizeInstructions('word '.repeat(100));
    expect(r.truncated).toBe(true);
    expect(r.summary.length).toBeLessThanOrEqual(181);
    expect(r.summary.endsWith('…')).toBe(true);
  });
  it('never ends a summary at a decimal or numbered fragment (live-QA fix 2026-12-12)', () => {
    const text = 'Handwritten declaration in English only, in the candidate’s own handwriting '
      + '(not in capital letters), with text as given in the notification (4.5 cm wide). '
      + 'Extra official wording follows here to push this well past the summary limit for the card.';
    const r = summarizeInstructions(text);
    expect(r.truncated).toBe(true);
    expect(r.summary).not.toMatch(/\(\d+\.$/);
    expect(r.summary.endsWith('(4.5 cm wide).')).toBe(true);
  });
  it('never leaves a dangling open parenthesis (live-QA fix 2026-12-12)', () => {
    const text = 'The signature should be signed on white paper with black ink pen and must not be '
      + 'in capital letters otherwise the application is liable to be rejected (not earlier than '
      + 'three months from the date of the notification and not later than the closing date).';
    const r = summarizeInstructions(text);
    expect(r.truncated).toBe(true);
    expect(r.summary).not.toContain('(not earlier than');
    expect((r.summary.match(/\(/g) ?? []).length)
      .toBe((r.summary.match(/\)/g) ?? []).length);
  });
  it('labels requiredness', () => {
    expect(requirednessLabel(rule('REQUIRED'))).toBe('Required');
    expect(requirednessLabel(rule('CONDITIONAL'))).toBe('Conditional');
    expect(requirednessLabel(rule('OPTIONAL'))).toBe('Optional');
  });
});
