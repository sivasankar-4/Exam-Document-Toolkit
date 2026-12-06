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
  const expected = format?.sourceValueText || 'the format stated in the official instructions';
  if (!file) return 'Choose one file in ' + expected + ' format.';
  if (!result || result.file !== file || result.rule !== rule) return 'File selected. Run the format check.';
  if (result.integrity === 'NEEDS_CHANGES' || (format && result.checks[format.checkKey] === 'NEEDS_CHANGES')) {
    return 'Needs changes: choose a readable ' + expected + ' file.';
  }
  return result.integrity === 'PASS' && format && result.checks[format.checkKey] === 'PASS'
    ? 'Format checked. This does not confirm file size or NTA acceptance.'
    : 'The Toolkit could not verify the format. Check official instructions.';
}
