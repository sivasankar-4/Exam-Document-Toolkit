/**
 * Lightweight exam metadata for routing, directory and titles
 * (Phase 4 Prompt 2). Full requirement data lives in profiles.ts and
 * loads only when an exam page opens. Keep in sync with
 * EXAM_PROFILE_ENTRIES — a test asserts they match.
 */
export interface ExamProfileMeta {
  slug: string;
  scopeLabel: string;
  examName: string;
  categoryPath: string;
  sourceDescription: string;
}

export const EXAM_PROFILE_META: readonly ExamProfileMeta[] = [
  { slug: 'jee-main', scopeLabel: 'JEE Main', examName: 'JEE Main 2027', categoryPath: '/exams', sourceDescription: 'the official NTA JEE Main 2027 Information Bulletin (Step 2) and the official NTA FAQ' },
  { slug: 'ssc-cgl', scopeLabel: 'SSC CGL 2026 · Online application', examName: 'SSC CGL 2026', categoryPath: '/exams/category/ssc', sourceDescription: 'the official SSC CGL 2026 examination notice' },
  { slug: 'ssc-chsl', scopeLabel: 'SSC CHSL 2026 · Online application', examName: 'SSC CHSL 2026', categoryPath: '/exams/category/ssc', sourceDescription: 'the official SSC CHSL 2026 examination notice' },
  { slug: 'ssc-selection-post', scopeLabel: 'SSC Selection Post Phase 14 · 2026 · Online application', examName: 'SSC Selection Post Phase 14 (2026)', categoryPath: '/exams/category/ssc', sourceDescription: 'the official SSC Selection Post Phase-XIV 2026 notice' },
  { slug: 'ssc-stenographer', scopeLabel: 'SSC Stenographer Grade C & D 2026 · Online application', examName: 'SSC Stenographer Grade C & D 2026', categoryPath: '/exams/category/ssc', sourceDescription: 'the official SSC Stenographer Grade C & D 2026 examination notice' },
  { slug: 'ssc-je', scopeLabel: 'SSC JE 2026 · Online application', examName: 'SSC JE 2026', categoryPath: '/exams/category/ssc', sourceDescription: 'the official SSC Junior Engineer 2026 examination notice' },
  { slug: 'ssc-jht', scopeLabel: 'SSC Combined Hindi Translators 2026 · Online application', examName: 'SSC Combined Hindi Translators 2026', categoryPath: '/exams/category/ssc', sourceDescription: 'the official SSC Combined Hindi Translators 2026 examination notice' },
  { slug: 'ssc-cpo', scopeLabel: 'SSC CPO 2026 · Online application', examName: 'SSC CPO 2026', categoryPath: '/exams/category/ssc', sourceDescription: 'the official SSC CPO 2026 examination notice (Sub-Inspector in Delhi Police and CAPFs)' },
  { slug: 'upsc-cds', scopeLabel: 'UPSC CDS (I) 2027 · Online application', examName: 'UPSC CDS (I) 2027', categoryPath: '/exams/category/upsc', sourceDescription: 'the official UPSC CDS (I) 2027 examination notice (No. 4/2027-CDS-I)' },
  { slug: 'upsc-nda', scopeLabel: 'UPSC NDA & NA (I) 2027 · Online application', examName: 'UPSC NDA & NA (I) 2027', categoryPath: '/exams/category/upsc', sourceDescription: 'the official UPSC NDA & NA (I) 2027 examination notice (No. 3/2027 NDA-I)' },
  { slug: 'ibps-po', scopeLabel: 'IBPS PO/MT-XVI · Online application', examName: 'IBPS PO/MT-XVI', categoryPath: '/exams/category/banking', sourceDescription: 'the official IBPS CRP PO/MT-XVI detailed notification (Annexure III)' },
  { slug: 'ibps-clerk', scopeLabel: 'IBPS Clerk (CRP CSA-XVI) · Online application', examName: 'IBPS Clerk (CRP CSA-XVI)', categoryPath: '/exams/category/banking', sourceDescription: 'the official IBPS CRP CSA-XVI detailed notification' },
  { slug: 'ibps-rrb-po', scopeLabel: 'IBPS RRB Officer (CRP RRBs-XV) · Online application', examName: 'IBPS RRB Officer (CRP RRBs-XV)', categoryPath: '/exams/category/banking', sourceDescription: 'the official IBPS CRP RRBs-XV detailed notification' },
  { slug: 'ibps-rrb-clerk', scopeLabel: 'IBPS RRB Office Assistant (CRP RRBs-XV) · Online application', examName: 'IBPS RRB Office Assistant (CRP RRBs-XV)', categoryPath: '/exams/category/banking', sourceDescription: 'the official IBPS CRP RRBs-XV detailed notification' },
  { slug: 'sbi-po', scopeLabel: 'SBI PO 2026 · Online application', examName: 'SBI PO 2026', categoryPath: '/exams/category/banking', sourceDescription: 'the official SBI PO advertisement (CRPD/PO/2026-27/09)' },
  { slug: 'sbi-clerk', scopeLabel: 'SBI Clerk (Junior Associates) 2026 · Online application', examName: 'SBI Clerk (Junior Associates) 2026', categoryPath: '/exams/category/banking', sourceDescription: 'the official SBI Junior Associates advertisement (CRPD/CR/2026-27/17)' },
  { slug: 'rrb-alp', scopeLabel: 'RRB ALP · CEN 01/2026 · Online application', examName: 'RRB ALP (CEN 01/2026)', categoryPath: '/exams/category/railways', sourceDescription: 'the official RRB CEN No. 01/2026 detailed notification (Assistant Loco Pilot)' },
  { slug: 'dsssb', scopeLabel: 'DSSSB Advertisement 06/2026 · Online application', examName: 'DSSSB Advertisement 06/2026', categoryPath: '/exams/category/other-government-exams', sourceDescription: 'the official DSSSB Advertisement No. 06/2026' },
  { slug: 'appsc-group-1', scopeLabel: 'APPSC Group-I 2026 · Online application', examName: 'APPSC Group-I 2026', categoryPath: '/exams/category/state-psc', sourceDescription: 'the official APPSC Group-I Notification No. 07/2026' },
];
