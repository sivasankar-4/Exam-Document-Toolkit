import type { DocumentRule } from './api';
import type { MachineResults } from './policy';

/**
 * Shared support helpers for registry entries that do not need an
 * exam-specific module like jeeSessionOne.ts. Everything here is
 * authority-neutral: wording says "the official instructions", never a
 * specific authority's name.
 */

/** Sentinel answer value for "not sure" on applicability questions. */
export const NOT_SURE = '__not-sure__';

/**
 * Portal-progress key factory: pass the exam slug (or any stable prefix) so
 * self-reported portal-step progress stays in its own namespace, separate
 * from document check confirmations used by the shared policy.
 */
export function portalProgressKeyFor(prefix: string): (documentKey: string) => string {
  return (documentKey: string) => prefix + '-portal-progress:' + documentKey;
}

/** Plain-English format feedback line for a chosen file. */
export function genericFormatFeedback(rule: DocumentRule, file?: File, result?: MachineResults): string {
  const format = rule.checks.find((check) => check.field === 'FORMAT' && check.kind === 'MACHINE');
  const expected = format?.sourceValueText || 'the format stated in the official instructions';
  if (!file) return 'Choose one file in ' + expected + ' format.';
  if (!result || result.file !== file || result.rule !== rule) return 'File selected. Run the format check.';
  if (result.integrity === 'NEEDS_CHANGES' || (format && result.checks[format.checkKey] === 'NEEDS_CHANGES')) {
    return 'Needs changes: choose a readable ' + expected + ' file.';
  }
  return result.integrity === 'PASS' && format && result.checks[format.checkKey] === 'PASS'
    ? 'Format checked. This does not confirm file size or acceptance by the authority.'
    : 'The Toolkit could not verify the format. Check the official instructions.';
}
