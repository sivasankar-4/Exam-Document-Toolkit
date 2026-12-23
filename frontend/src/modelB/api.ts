import { API_BASE_URL } from '../api/config';
export type Availability = 'VERIFIED_SUPPORTED' | 'NOT_YET_VERIFIED' | 'NOT_SUPPORTED';
export interface Category { slug: string; label: string }
export interface Exam { slug: string; displayName: string; availability: Availability }
export interface Scope { examSlug: string; cycleKey: string; sessionKey: string; stageKey: string }
export interface Pin { profileId: string; versionId: string; scope: Scope }
export interface ExamRequirements extends Exam { scopes: Pin[] }
export type Answer = boolean | string;
export interface Condition { questionKey: string; operator: 'EQ'; value: Answer }
export type PreparationMethod = 'PHOTO' | 'SIGNATURE' | 'THUMB_IMPRESSION' | 'DECLARATION' | 'PDF'
  | 'COMPRESSION' | 'CUSTOM_SPEC' | 'EXTERNAL_FILE' | 'OFFICIAL_PORTAL';
export interface DocumentCheck {
  checkKey: string;
  kind: 'MACHINE' | 'APPLICANT_CONFIRMATION' | 'PORTAL' | 'UNRESOLVED';
  field: 'FORMAT' | 'FILE_BYTES' | 'WIDTH_PX' | 'HEIGHT_PX' | 'PDF_PAGE_COUNT' | 'DPI' | 'TEXT' | 'INSTRUCTION';
  enforcement: 'MANDATORY' | 'PREFERRED';
  value: unknown;
  sourceValueText?: string | null;
  evidenceKeys: string[];
}
export interface DocumentRule {
  documentKey: string;
  label: string;
  requiredness: 'REQUIRED' | 'OPTIONAL' | 'CONDITIONAL';
  fulfillment: 'TOOLKIT' | 'EXTERNAL_FILE' | 'OFFICIAL_PORTAL';
  preparationMethod: PreparationMethod;
  instructions: string;
  condition: Condition | null;
  /** Static profile only. Selecting this conditional upload replaces the named document. */
  replaces?: string;
  checks: DocumentCheck[];
}
export interface PublicSource {
  key: string; url: string; title: string; locator: string;
  editionOrCorrigendum: string; publicationDate: string | null;
}
export interface PublicLimitation { issueKey: string; publicExplanation: string }
export interface ActiveProfile extends Pin {
  rules: DocumentRule[];
  sources: PublicSource[];
  limitations: PublicLimitation[];
}
export type PinnedStatusName = 'ACTIVE_UNCHANGED' | 'REPLACED' | 'WITHDRAWN' | 'STATUS_UNKNOWN';
export interface PinnedStatus {
  profileId: string;
  requestedVersionId: string;
  currentActiveVersionId: string | null;
  scope: Scope | null;
  status: PinnedStatusName;
  checkedAt: string | null;
  message: string;
}
export class ModelBApiError extends Error {
  constructor(readonly status: number) {
    super('Verified checklist information could not be loaded.');
  }
}

const BASE_URL = API_BASE_URL;
const ROOT = '/public';
const AVAILABILITY = ['VERIFIED_SUPPORTED', 'NOT_YET_VERIFIED', 'NOT_SUPPORTED'] as const;
const METHODS = ['PHOTO', 'SIGNATURE', 'THUMB_IMPRESSION', 'DECLARATION', 'PDF',
  'COMPRESSION', 'CUSTOM_SPEC', 'EXTERNAL_FILE', 'OFFICIAL_PORTAL'] as const;
const KEY = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function read(path: string): Promise<unknown> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(BASE_URL + ROOT + path, {
      method: 'GET', credentials: 'omit', cache: 'no-store', signal: controller.signal,
    });
    if (response.status !== 200) throw new ModelBApiError(response.status);
    return await response.json();
  } finally {
    clearTimeout(timeout);
  }
}

function invalid(): never { throw new ModelBApiError(502); }

function record(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid();
  return input as Record<string, unknown>;
}

function text(input: unknown): string {
  if (typeof input !== 'string' || !input.trim()) invalid();
  return input;
}

function key(input: unknown): string {
  const value = text(input);
  if (!KEY.test(value)) invalid();
  return value;
}

function oneOf<const T extends string>(input: unknown, options: readonly T[]): T {
  if (typeof input !== 'string' || !options.includes(input as T)) invalid();
  return input as T;
}

function items<T>(input: unknown, parse: (entry: unknown) => T): T[] {
  if (!Array.isArray(input)) invalid();
  return input.map(parse);
}

function distinct<T>(input: T[], identity: (entry: T) => string): T[] {
  if (new Set(input.map(identity)).size !== input.length) invalid();
  return input;
}

function id(input: unknown): string {
  const value = text(input);
  if (!/^[1-9][0-9]{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) invalid();
  return value;
}

function scope(input: unknown): Scope {
  const value = record(input);
  const cycleKey = key(value.cycleKey);
  if (['none', 'unknown', 'latest'].includes(cycleKey)) invalid();
  return { examSlug: key(value.examSlug), cycleKey, sessionKey: key(value.sessionKey), stageKey: key(value.stageKey) };
}

export function scopesEqual(a: Scope, b: Scope): boolean {
  return a.examSlug === b.examSlug && a.cycleKey === b.cycleKey &&
    a.sessionKey === b.sessionKey && a.stageKey === b.stageKey;
}

function parsePin(input: unknown): Pin {
  const value = record(input);
  return { profileId: id(value.profileId), versionId: id(value.versionId), scope: scope(value.scope) };
}

function parseExam(input: unknown): Exam {
  const value = record(input);
  return { slug: key(value.slug), displayName: text(value.displayName), availability: oneOf(value.availability, AVAILABILITY) };
}

function parseRule(input: unknown): DocumentRule {
  const r = record(input);
  const requiredness = oneOf(r.requiredness, ['REQUIRED', 'OPTIONAL', 'CONDITIONAL']);
  const fulfillment = oneOf(r.fulfillment, ['TOOLKIT', 'EXTERNAL_FILE', 'OFFICIAL_PORTAL']);
  const preparationMethod = oneOf(r.preparationMethod, METHODS);
  if (fulfillment === 'OFFICIAL_PORTAL' ? preparationMethod !== 'OFFICIAL_PORTAL'
    : fulfillment === 'EXTERNAL_FILE' ? preparationMethod !== 'EXTERNAL_FILE'
    : preparationMethod === 'OFFICIAL_PORTAL') invalid();
  let condition: Condition | null = null;
  if (requiredness === 'CONDITIONAL') {
    const c = record(r.condition);
    condition = { questionKey: key(c.questionKey), operator: oneOf(c.operator, ['EQ']),
      value: typeof c.value === 'boolean' ? c.value : key(c.value) };
  } else if (r.condition !== null) invalid();
  const checks = distinct(items(r.checks, input => {
    const c = record(input);
    const kind = oneOf(c.kind, ['MACHINE', 'APPLICANT_CONFIRMATION', 'PORTAL', 'UNRESOLVED']);
    const field = oneOf(c.field, ['FORMAT', 'FILE_BYTES', 'WIDTH_PX', 'HEIGHT_PX', 'PDF_PAGE_COUNT', 'DPI', 'TEXT', 'INSTRUCTION']);
    if (fulfillment === 'OFFICIAL_PORTAL' ? !['UNRESOLVED', 'PORTAL'].includes(kind) : kind === 'PORTAL') invalid();
    if ((kind === 'APPLICANT_CONFIRMATION' || kind === 'PORTAL') &&
      (!['TEXT', 'INSTRUCTION'].includes(field) || typeof c.value !== 'string' || !c.value.trim())) invalid();
    if (kind === 'UNRESOLVED' && c.value !== null) invalid();
    return { checkKey: key(c.checkKey), kind, field, enforcement: oneOf(c.enforcement, ['MANDATORY', 'PREFERRED']),
      value: c.value, sourceValueText: c.sourceValueText == null ? null : text(c.sourceValueText),
      evidenceKeys: items(c.evidenceKeys, key) } satisfies DocumentCheck;
  }), c => c.checkKey);
  return { documentKey: key(r.documentKey), label: text(r.label), instructions: text(r.instructions),
    requiredness, fulfillment, preparationMethod, condition, checks };
}

function publicUrl(input: unknown): string {
  try {
    const value = text(input);
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port) return value;
  } catch { /* Invalid URLs are a malformed response. */ }
  return invalid();
}

export async function getCategories(): Promise<Category[]> {
  return distinct(items(await read('/exam-categories'), entry => {
    const c = record(entry);
    return { slug: key(c.slug), label: text(c.label) };
  }), c => c.slug);
}

export async function getExams(categorySlug: string): Promise<Exam[]> {
  return distinct(items(await read('/exam-categories/' + key(categorySlug) + '/exams'), parseExam), e => e.slug);
}

export async function getRequirements(examSlug: string): Promise<ExamRequirements> {
  const response = await read('/exam-catalog/' + key(examSlug) + '/requirements');
  const exam = parseExam(response);
  const scopes = distinct(items(record(response).scopes, parsePin), p => p.profileId);
  if (exam.slug !== examSlug || scopes.some(p => p.scope.examSlug !== examSlug)
    || ((exam.availability === 'VERIFIED_SUPPORTED') !== (scopes.length > 0))) invalid();
  return { ...exam, scopes };
}

export async function getActiveProfile(profileId: string): Promise<ActiveProfile> {
  const response = record(await read('/requirement-profiles/' + id(profileId) + '/active'));
  const pin = parsePin(response);
  if (pin.profileId !== profileId) invalid();
  const rules = distinct(items(response.rules, parseRule), r => r.documentKey);
  if (!rules.length) invalid();
  // A question key is a shared answer, not a rule-specific free-form input.
  const answerTypes = new Map<string, string>();
  for (const rule of rules) {
    const condition = rule.condition;
    if (!condition) continue;
    const previous = answerTypes.get(condition.questionKey);
    if (previous && previous !== typeof condition.value) invalid();
    answerTypes.set(condition.questionKey, typeof condition.value);
  }
  const sources = distinct(items(response.sources, entry => {
    const s = record(entry);
    return { key: key(s.key), url: publicUrl(s.url), title: text(s.title), locator: text(s.locator),
      editionOrCorrigendum: text(s.editionOrCorrigendum),
      publicationDate: s.publicationDate == null ? null : text(s.publicationDate) };
  }), s => s.key);
  const limitations = distinct(items(response.limitations, entry => {
    const l = record(entry);
    return { issueKey: key(l.issueKey), publicExplanation: text(l.publicExplanation) };
  }), l => l.issueKey);
  return { ...pin, rules, sources, limitations };
}

export function unknownStatus(pin: Pin): PinnedStatus {
  return { profileId: pin.profileId, requestedVersionId: pin.versionId, currentActiveVersionId: null,
    scope: null, status: 'STATUS_UNKNOWN', checkedAt: null,
    message: 'The active checklist could not be confirmed. Your files are still on this device.' };
}

function timestamp(input: unknown): string {
  const value = text(input);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(value)) invalid();
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 19) !== value.slice(0, 19)) invalid();
  return value;
}

export function parsePinnedStatus(input: unknown, pin: Pin): PinnedStatus {
  try {
    const result = record(input);
    if (id(result.profileId) !== pin.profileId || id(result.requestedVersionId) !== pin.versionId) invalid();
    const status = oneOf(result.status, ['ACTIVE_UNCHANGED', 'REPLACED', 'WITHDRAWN']);
    const resolvedScope = scope(result.scope);
    if (!scopesEqual(resolvedScope, pin.scope)) invalid();
    const currentActiveVersionId = result.currentActiveVersionId === null ? null : id(result.currentActiveVersionId);
    if (status === 'ACTIVE_UNCHANGED' ? currentActiveVersionId !== pin.versionId
      : status === 'REPLACED' ? currentActiveVersionId === null || currentActiveVersionId === pin.versionId
      : currentActiveVersionId !== null) invalid();
    return { profileId: pin.profileId, requestedVersionId: pin.versionId, currentActiveVersionId,
      scope: resolvedScope, status, checkedAt: timestamp(result.checkedAt), message: text(result.message) };
  } catch {
    return unknownStatus(pin);
  }
}

export async function checkPinnedStatus(pin: Pin): Promise<PinnedStatus> {
  try {
    const p = id(pin.profileId);
    const v = id(pin.versionId);
    return parsePinnedStatus(await read('/requirement-profiles/' + p + '/versions/' + v + '/status'), pin);
  } catch {
    return unknownStatus(pin);
  }
}
