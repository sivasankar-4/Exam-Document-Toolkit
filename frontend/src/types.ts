/** Shared domain types mirroring the backend API DTOs. */

export interface Authority {
  id: number;
  name: string;
  shortName: string | null;
  websiteUrl: string | null;
  description: string | null;
  demo?: boolean;
}

export interface Examination {
  id: number;
  authorityId: number;
  authorityName: string;
  name: string;
  code: string | null;
  category: string;
  description: string | null;
  demo?: boolean;
}

export interface Recruitment {
  id: number;
  examinationId: number;
  name: string;
  examYear: number | null;
  description: string | null;
  demo?: boolean;
}

export interface ExamNotification {
  id: number;
  recruitmentId: number;
  identifier: string;
  title: string;
  examYear: number | null;
  version: string;
  status: 'DRAFT' | 'VERIFIED' | 'PUBLISHED' | 'SUPERSEDED';
  publicationDate: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  officialUrl: string | null;
  lastReviewedDate: string | null;
  contentRevision?: number; // Admin responses only.
  verified: boolean;
  demo?: boolean;
}

export interface OfficialSource {
  id: number;
  notificationId: number;
  sourceType: string;
  url: string | null;
  documentReference: string | null;
  pageReference: string | null;
  notes: string | null;
}

export interface DocumentTypeInfo {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

/**
 * A document specification the processors can work against.
 * Mirrors the backend DocumentRequirement, but also used for user-entered
 * custom specifications on the Independent Tools page.
 */
export interface DocumentSpec {
  /** Backend requirement id, or a local key for custom specs. */
  key: string;
  documentTypeCode: string;
  documentTypeName: string;
  mandatory: boolean;
  acceptedInputFormats: string[] | null;
  outputFormat: string | null;
  minSizeBytes: number | null;
  maxSizeBytes: number | null;
  widthPx: number | null;
  heightPx: number | null;
  minWidthPx: number | null;
  maxWidthPx: number | null;
  minHeightPx: number | null;
  maxHeightPx: number | null;
  aspectRatio: string | null;
  backgroundRule: string | null;
  additionalInstructions: string | null;
  sourceReference: string | null;
  needsReview: boolean;
}

export interface RequirementDto {
  id: number;
  notificationId: number;
  documentTypeId: number;
  documentTypeCode: string;
  documentTypeName: string;
  mandatory: boolean;
  acceptedInputFormats: string | null; // JSON array as text, e.g. '["JPEG","PNG"]'
  outputFormat: string | null;
  minSizeBytes: number | null;
  maxSizeBytes: number | null;
  widthPx: number | null;
  heightPx: number | null;
  minWidthPx: number | null;
  maxWidthPx: number | null;
  minHeightPx: number | null;
  maxHeightPx: number | null;
  aspectRatio: string | null;
  backgroundRule: string | null;
  additionalInstructions: string | null;
  sourceReference: string | null;
  needsReview: boolean;
  displayOrder: number;
}

export function requirementToSpec(r: RequirementDto): DocumentSpec {
  let formats: string[] | null = null;
  if (r.acceptedInputFormats) {
    try {
      const parsed: unknown = JSON.parse(r.acceptedInputFormats);
      if (Array.isArray(parsed)) formats = parsed.map(String);
    } catch {
      formats = null;
    }
  }
  return {
    key: `req-${r.id}`,
    documentTypeCode: r.documentTypeCode,
    documentTypeName: r.documentTypeName,
    mandatory: r.mandatory,
    acceptedInputFormats: formats,
    outputFormat: r.outputFormat,
    minSizeBytes: r.minSizeBytes,
    maxSizeBytes: r.maxSizeBytes,
    widthPx: r.widthPx,
    heightPx: r.heightPx,
    minWidthPx: r.minWidthPx,
    maxWidthPx: r.maxWidthPx,
    minHeightPx: r.minHeightPx,
    maxHeightPx: r.maxHeightPx,
    aspectRatio: r.aspectRatio,
    backgroundRule: r.backgroundRule,
    additionalInstructions: r.additionalInstructions,
    sourceReference: r.sourceReference,
    needsReview: r.needsReview,
  };
}

export const CATEGORIES = [
  'Central Government',
  'Banking',
  'Railways',
  'Medical Entrance',
  'Engineering Entrance',
  'State Government',
  'Other Competitive Examinations',
] as const;

/**
 * Human-readable size using the toolkit's disclosed convention
 * (1 KB = 1,000 bytes, Option B) so displayed sizes agree with the
 * printed ranges enforced on the exam pages.
 */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return '—';
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1000 * 1000) return `${(bytes / 1000).toFixed(1)} KB`;
  return `${(bytes / (1000 * 1000)).toFixed(2)} MB`;
}
