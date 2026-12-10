import type { DocumentRule, Scope } from './api';
import type { MachineResults } from './policy';

export const JEE_NOT_SURE = '__not-sure__';

export function isJeeSessionOne(scope: Scope): boolean {
  return scope.examSlug === 'jee-main' && scope.cycleKey === '2027'
    && scope.sessionKey === 'session-1' && scope.stageKey === 'online-application';
}

export const jeeConditionPrompts: Readonly<Record<string, string>> = {
  'disability-or-udid-applies': 'Does your NTA application require a disability certificate or UDID card?',
  'writing-limitation-applies': 'Do the NTA instructions for your accommodation require a certificate regarding physical limitation to write?',
  'non-indian-passport-applies': 'Are you applying as a foreign national (including OCI), using a non-Indian passport?',
  'category-details-applies': 'Are you claiming a reservation category that requires certificate or acknowledgement details?',
};

// Separate namespace from document check confirmations used by the shared policy.
export const jeePortalProgressKey = (documentKey: string) => 'jee-portal-progress:' + documentKey;

export function jeeFormatFeedback(rule: DocumentRule, file?: File, result?: MachineResults): string {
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
    ? 'File type checked. This does not confirm file size or guarantee NTA will accept the file.'
    : 'We could not check the file type. Check the official instructions.';
}
