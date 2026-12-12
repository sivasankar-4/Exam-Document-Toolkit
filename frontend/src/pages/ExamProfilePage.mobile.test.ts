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
  it('labels requiredness', () => {
    expect(requirednessLabel(rule('REQUIRED'))).toBe('Required');
    expect(requirednessLabel(rule('CONDITIONAL'))).toBe('Conditional');
    expect(requirednessLabel(rule('OPTIONAL'))).toBe('Optional');
  });
});
