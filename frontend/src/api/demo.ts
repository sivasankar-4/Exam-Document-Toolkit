import type {
  Authority,
  DocumentSpec,
  ExamNotification,
  Examination,
  Recruitment,
} from '../types';

/**
 * DEMONSTRATION DATA — synthetic fixtures used ONLY when the backend API is
 * unreachable, so the interface can be explored offline. Every item carries
 * `demo: true` and the UI badges it "Demonstration data — not a verified
 * official preset". These are NOT real exam specifications and must never be
 * presented as official.
 */

export const DEMO_AUTHORITIES: Authority[] = [
  { id: -1, name: 'Demo Staff Selection Commission', shortName: 'Demo SSC', websiteUrl: null, description: 'Demonstration authority.', demo: true },
  { id: -2, name: 'Demo Banking Personnel Institute', shortName: 'Demo IBPS', websiteUrl: null, description: 'Demonstration authority.', demo: true },
];

export const DEMO_EXAMINATIONS: Examination[] = [
  { id: -1, authorityId: -1, authorityName: 'Demo Staff Selection Commission', name: 'Demo Combined Graduate Level Examination', code: 'DEMO-CGL', category: 'Central Government', description: 'Demonstration examination.', demo: true },
  { id: -2, authorityId: -2, authorityName: 'Demo Banking Personnel Institute', name: 'Demo Probationary Officers Examination', code: 'DEMO-PO', category: 'Banking', description: 'Demonstration examination.', demo: true },
];

export const DEMO_RECRUITMENTS: Recruitment[] = [
  { id: -1, examinationId: -1, name: 'Demo Recruitment 2026', examYear: 2026, description: 'Demonstration recruitment.', demo: true },
  { id: -2, examinationId: -2, name: 'Demo PO Recruitment 2026', examYear: 2026, description: 'Demonstration recruitment.', demo: true },
];

export const DEMO_NOTIFICATIONS: ExamNotification[] = [
  {
    id: -1, recruitmentId: -1, identifier: 'DEMO-NOTIF-2026-001', title: 'Demo Notification 2026',
    examYear: 2026, version: '1.0', status: 'PUBLISHED', publicationDate: null, effectiveFrom: null,
    effectiveTo: null, officialUrl: null, lastReviewedDate: null, verified: false, demo: true,
  },
  {
    id: -2, recruitmentId: -2, identifier: 'DEMO-NOTIF-2026-002', title: 'Demo PO Notification 2026',
    examYear: 2026, version: '1.0', status: 'PUBLISHED', publicationDate: null, effectiveFrom: null,
    effectiveTo: null, officialUrl: null, lastReviewedDate: null, verified: false, demo: true,
  },
];

/** Demonstration document specs — plausible shapes, NOT real official values. */
export const DEMO_SPECS: Record<number, DocumentSpec[]> = {
  [-1]: [
    {
      key: 'demo-photo', documentTypeCode: 'PHOTOGRAPH', documentTypeName: 'Photograph', mandatory: true,
      acceptedInputFormats: ['JPEG', 'PNG'], outputFormat: 'JPEG',
      minSizeBytes: 20 * 1024, maxSizeBytes: 50 * 1024, widthPx: 350, heightPx: 450,
      minWidthPx: null, maxWidthPx: null, minHeightPx: null, maxHeightPx: null,
      aspectRatio: null, backgroundRule: 'White background (demonstration value).',
      additionalInstructions: 'Demonstration instructions only.', sourceReference: 'Demo fixture',
      needsReview: false,
    },
    {
      key: 'demo-signature', documentTypeCode: 'SIGNATURE', documentTypeName: 'Signature', mandatory: true,
      acceptedInputFormats: ['JPEG', 'PNG'], outputFormat: 'JPEG',
      minSizeBytes: 10 * 1024, maxSizeBytes: 20 * 1024, widthPx: 280, heightPx: 120,
      minWidthPx: null, maxWidthPx: null, minHeightPx: null, maxHeightPx: null,
      aspectRatio: null, backgroundRule: 'White background (demonstration value).',
      additionalInstructions: 'Demonstration instructions only.', sourceReference: 'Demo fixture',
      needsReview: false,
    },
    {
      key: 'demo-certificate', documentTypeCode: 'CERTIFICATE', documentTypeName: 'Educational Certificate (PDF)',
      mandatory: false, acceptedInputFormats: ['PDF'], outputFormat: 'PDF',
      minSizeBytes: null, maxSizeBytes: 300 * 1024, widthPx: null, heightPx: null,
      minWidthPx: null, maxWidthPx: null, minHeightPx: null, maxHeightPx: null,
      aspectRatio: null, backgroundRule: null,
      additionalInstructions: 'Demonstration instructions only.', sourceReference: 'Demo fixture',
      needsReview: false,
    },
  ],
  [-2]: [
    {
      key: 'demo-po-photo', documentTypeCode: 'PHOTOGRAPH', documentTypeName: 'Photograph', mandatory: true,
      acceptedInputFormats: ['JPEG'], outputFormat: 'JPEG',
      minSizeBytes: 20 * 1024, maxSizeBytes: 50 * 1024, widthPx: 200, heightPx: 230,
      minWidthPx: null, maxWidthPx: null, minHeightPx: null, maxHeightPx: null,
      aspectRatio: null, backgroundRule: null,
      additionalInstructions: 'Demonstration instructions only.', sourceReference: 'Demo fixture',
      needsReview: false,
    },
    {
      key: 'demo-po-declaration', documentTypeCode: 'DECLARATION', documentTypeName: 'Handwritten Declaration',
      mandatory: true, acceptedInputFormats: ['JPEG', 'PNG'], outputFormat: 'JPEG',
      minSizeBytes: 50 * 1024, maxSizeBytes: 100 * 1024, widthPx: 800, heightPx: 400,
      minWidthPx: null, maxWidthPx: null, minHeightPx: null, maxHeightPx: null,
      aspectRatio: null, backgroundRule: 'White paper (demonstration value).',
      additionalInstructions: 'Demonstration instructions only.', sourceReference: 'Demo fixture',
      needsReview: false,
    },
  ],
};
