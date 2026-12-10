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
  const expected = format?.sourceValueText;
  if (!file) return expected
    ? `Choose a ${expected} file.`
    : 'Choose a file type allowed by the official instructions.';
  if (!result || result.file !== file || result.rule !== rule) return 'The file type has not been checked yet.';
  if (result.integrity === 'NEEDS_CHANGES' || (format && result.checks[format.checkKey] === 'NEEDS_CHANGES')) {
    return expected
      ? `Needs changes: choose a readable ${expected} file.`
      : 'Needs changes: choose a readable file allowed by the official instructions.';
  }
  return result.integrity === 'PASS' && format && result.checks[format.checkKey] === 'PASS'
    ? 'File type checked. This does not confirm file size or acceptance by the authority.'
    : 'We could not check the file type. Check the official instructions.';
}
