import { Link, useParams } from 'react-router-dom';
import { EXAM_PROFILE_META } from '../modelB/profileMeta';
import {
  BankingIcon,
  JeeIcon,
  NeetIcon,
  OtherEntranceIcon,
  OtherGovtIcon,
  RailwaysIcon,
  SscIcon,
  StatePscIcon,
  UpscIcon,
} from '../components/ToolIcons';

export const EXAM_CATEGORIES = [
  { slug: 'ssc', label: 'SSC', icon: SscIcon, sources: [['Staff Selection Commission', 'https://ssc.gov.in/']] },
  { slug: 'upsc', label: 'UPSC', icon: UpscIcon, sources: [['Union Public Service Commission', 'https://upsc.gov.in/']] },
  { slug: 'banking', label: 'Banking', icon: BankingIcon, sources: [['Institute of Banking Personnel Selection', 'https://www.ibps.in/']] },
  { slug: 'railways', label: 'Railways', icon: RailwaysIcon, sources: [['Railway Recruitment Board, Chandigarh', 'https://www.rrbcdg.gov.in/']] },
  { slug: 'neet', label: 'NEET', icon: NeetIcon, sources: [['NTA NEET', 'https://neet.nta.nic.in/']] },
  { slug: 'jee', label: 'JEE', icon: JeeIcon, sources: [['NTA JEE Main', 'https://jeemain.nta.nic.in/']] },
  { slug: 'state-psc', label: 'State PSC', icon: StatePscIcon, sources: [
    ['Tamil Nadu Public Service Commission', 'https://www.tnpsc.gov.in/'],
    ['Telangana Public Service Commission', 'https://www.tgpsc.gov.in/'],
  ] },
  { slug: 'other-government-exams', label: 'Other Government Exams', icon: OtherGovtIcon, sources: [
    ['Delhi Subordinate Services Selection Board', 'https://dsssb.delhi.gov.in/'],
  ] },
  { slug: 'other-entrance-exams', label: 'Other Entrance Exams', icon: OtherEntranceIcon, sources: [['National Testing Agency', 'https://nta.ac.in/']] },
] as const;

export const examCategoryPath = (slug: string) => '/exams/category/' + encodeURIComponent(slug);

// Owner decision 2026-12-07: the JEE category holds exactly one exam and its
// requirements are the same for every session, so its card skips the category
// listing and links straight to the JEE Main page. NEET is the same shape —
// one exam, no sub-examinations — so its card links straight to the NEET
// page. Every other category keeps its listing page via examCategoryPath.
const DIRECT_CATEGORY_PAGES: Readonly<Record<string, string>> = {
  jee: '/exams/jee-main',
  neet: '/exams/neet',
};
export const examCategoryHref = (slug: string) => DIRECT_CATEGORY_PAGES[slug] ?? examCategoryPath(slug);

// Exams whose official notification has not been published yet (verified
// 2026-12-07 against the authority's site): they are named on the category
// page with an honest "not published yet" note — no requirements, no specs
// and no page of their own — so applicants can see the exam was not
// forgotten. When the notice is published and its requirements are
// researched, the exam moves into the registry (modelB/profiles.ts), gets
// its own page, and its entry here is removed.
export const PENDING_CATEGORY_EXAMS: Readonly<Record<string, ReadonlyArray<{
  label: string;
  detail: string;
  /** Official site for THIS exam when it differs from the category's
   *  authority (e.g. RBI exams inside the IBPS-led Banking category). */
  officialSite?: readonly [string, string];
}>>> = {
  ssc: [
    {
      label: 'SSC MTS & Havaldar 2026',
      detail: 'The official notification has not been published yet, so there are no verified requirements to show. Requirements will appear here once the official notification is published and verified.',
    },
    {
      label: 'SSC GD Constable 2027',
      detail: 'The official notification has not been published yet, so there are no verified requirements to show. Requirements will appear here once the official notification is published and verified.',
    },
  ],
  upsc: [
    {
      label: 'CISF AC (Exe) LDCE 2027',
      detail: 'The official notification could not be verified from the official UPSC website yet, so there are no verified requirements to show. Requirements will appear here once the official notification is verified.',
    },
    {
      label: 'Civil Services Examination 2027',
      detail: 'The official notification has not been published yet, so there are no verified requirements to show. The UPSC calendar schedules the notification for 12 January 2027. Requirements will appear here once the official notification is published and verified.',
    },
    {
      label: 'Indian Forest Service 2027',
      detail: 'The official notification has not been published yet, so there are no verified requirements to show. It is published with the Civil Services Examination notification, scheduled for 12 January 2027. Requirements will appear here once the official notification is published and verified.',
    },
    {
      label: 'IES / ISS 2027',
      detail: 'The official notification has not been published yet, so there are no verified requirements to show. The UPSC calendar schedules the notification for 10 February 2027. Requirements will appear here once the official notification is published and verified.',
    },
    {
      label: 'Combined Medical Services 2027',
      detail: 'The official notification has not been published yet, so there are no verified requirements to show. The UPSC calendar schedules the notification for 3 March 2027. Requirements will appear here once the official notification is published and verified.',
    },
    {
      label: 'CDS (II) 2027',
      detail: 'The official notification has not been published yet, so there are no verified requirements to show. The UPSC calendar schedules the notification for 12 May 2027. Requirements will appear here once the official notification is published and verified.',
    },
  ],
  railways: [
    {
      label: 'RRB NTPC',
      detail: 'The official notification could not be verified from an official RRB website yet, so there are no verified requirements to show. Requirements will appear here once the official notification is verified.',
    },
    {
      label: 'RRB Group D (Level 1)',
      detail: 'The official notification could not be verified from an official RRB website yet, so there are no verified requirements to show. Requirements will appear here once the official notification is verified.',
    },
    {
      label: 'RRB Junior Engineer',
      detail: 'The official notification could not be verified from an official RRB website yet, so there are no verified requirements to show. Requirements will appear here once the official notification is verified.',
    },
    {
      label: 'RRB CEN 09/2026 (Isolated Categories)',
      detail: 'The official notification could not be verified from an official RRB website yet, so there are no verified requirements to show. Requirements will appear here once the official notification is verified.',
    },
  ],
  banking: [
    {
      label: 'RBI Assistant',
      detail: 'The official notification could not be verified from the official RBI website yet, so there are no verified requirements to show. Requirements will appear here once the official notification is verified.',
      officialSite: ['Reserve Bank of India', 'https://rbi.org.in/'],
    },
    {
      label: 'RBI Grade B',
      detail: 'The official notification could not be verified from the official RBI website yet, so there are no verified requirements to show. Requirements will appear here once the official notification is verified.',
      officialSite: ['Reserve Bank of India', 'https://rbi.org.in/'],
    },
  ],
};

/**
 * Whether a category currently leads to any checklist content: a direct
 * exam page (JEE/NEET), at least one researched profile, or at least one
 * named pending exam. A category with none of these (today: Other
 * Entrance Exams) is shown muted with a "No checklists yet" line so its
 * card does not imply available checklists (Phase 2, D6). Navigation is
 * unchanged — the card still links to the category page, which states the
 * honest availability.
 */
export function categoryHasChecklists(slug: string): boolean {
  if (slug in DIRECT_CATEGORY_PAGES) return true;
  if ((PENDING_CATEGORY_EXAMS[slug] ?? []).length > 0) return true;
  return EXAM_PROFILE_META.some((entry) => entry.categoryPath === examCategoryPath(slug));
}

// This directory never fetches notification-backed data or claims an exam is supported.
export default function ExamDirectory() {
  const { categorySlug } = useParams();
  const category = EXAM_CATEGORIES.find(({ slug }) => slug === categorySlug);
  // Exams with a researched requirement profile in this category, from the
  // registry (modelB/profiles.ts) — never hardcoded per category.
  const categoryEntries = category
    ? EXAM_PROFILE_META.filter((entry) => entry.categoryPath === examCategoryPath(category.slug))
    : [];
  const pendingEntries = category ? PENDING_CATEGORY_EXAMS[category.slug] ?? [] : [];

  return (
    <section className="space-y-4">
      {categorySlug && <Link className="inline-flex min-h-[44px] items-center py-2 text-primary underline" to="/exams">All exam categories</Link>}
      <h1 className="type-h1">
        {category?.label ?? (categorySlug ? 'Examination category not found' : 'Select an examination category')}
      </h1>
      {!categorySlug && (
        <p className="text-sm text-secondary">
          Choose a category to see which exam checklists are available. Not every exam in a
          category is supported.
        </p>
      )}
      {!categorySlug ? (
        <ul className="grid gap-3 sm:grid-cols-3">
          {EXAM_CATEGORIES.map(({ slug, label, icon: Icon }) => (
            <li key={slug}>
              {categoryHasChecklists(slug) ? (
                <Link className="card flex flex-col items-center text-center text-lg font-bold text-navy hover:border-primary" to={examCategoryHref(slug)}>
                  <Icon />
                  {label}
                </Link>
              ) : (
                <Link className="card flex flex-col items-center border-dashed bg-subtle text-center text-lg font-bold text-secondary hover:border-primary" to={examCategoryHref(slug)}>
                  <Icon />
                  {label}
                  <span className="text-sm font-normal">No checklists yet</span>
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : category ? (
        <div className="space-y-3">
        {categoryEntries.length > 0 ? (
          categoryEntries.map((entry) => (
            <Link
              key={entry.slug}
              className="card block space-y-2 transition-colors duration-150 hover:border-primary hover:bg-primary-subtle"
              to={'/exams/' + entry.slug}
            >
              <p className="type-h4">{entry.scopeLabel}</p>
              <p className="text-sm text-secondary">
                Requirements and preparation on one page — researched from {entry.sourceDescription}.
              </p>
            </Link>
          ))
        ) : (
        <div className="card space-y-2">
          <p role="status">Exam checklists are currently unavailable here. Check your authority's official instructions.</p>
          <ul className="flex flex-wrap gap-3">
            {category.sources.map(([name, url]) => (
              <li key={url}><a className="inline-flex min-h-[44px] items-center py-2 text-primary underline" href={url} target="_blank" rel="noreferrer">{name} official site</a></li>
            ))}
          </ul>
        </div>
        )}
        {pendingEntries.map((pending) => (
          <div key={pending.label} className="card space-y-2">
            <p className="type-h4">{pending.label}</p>
            <p className="text-sm text-secondary">{pending.detail}</p>
            <ul className="flex flex-wrap gap-3">
              {(pending.officialSite ? [pending.officialSite] : category.sources).map(([name, url]) => (
                <li key={url}><a className="inline-flex min-h-[44px] items-center py-2 text-primary underline" href={url} target="_blank" rel="noreferrer">{name} official site</a></li>
              ))}
            </ul>
          </div>
        ))}
        </div>
      ) : (
        <p role="status">This examination category was not found. Choose one from the directory.</p>
      )}
    </section>
  );
}
