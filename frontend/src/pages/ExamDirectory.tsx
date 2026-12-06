import { Link, useParams } from 'react-router-dom';

export const EXAM_CATEGORIES = [
  { slug: 'ssc', label: 'SSC', sources: [['Staff Selection Commission', 'https://ssc.gov.in/']] },
  { slug: 'upsc', label: 'UPSC', sources: [['Union Public Service Commission', 'https://upsc.gov.in/']] },
  { slug: 'banking', label: 'Banking', sources: [['Institute of Banking Personnel Selection', 'https://www.ibps.in/']] },
  { slug: 'railways', label: 'Railways', sources: [['Railway Recruitment Board, Chandigarh', 'https://www.rrbcdg.gov.in/']] },
  { slug: 'neet', label: 'NEET', sources: [['NTA NEET', 'https://neet.nta.nic.in/']] },
  { slug: 'jee', label: 'JEE', sources: [['NTA JEE Main', 'https://jeemain.nta.nic.in/']] },
  { slug: 'state-psc', label: 'State PSC', sources: [
    ['Tamil Nadu Public Service Commission', 'https://www.tnpsc.gov.in/'],
    ['Telangana Public Service Commission', 'https://www.tgpsc.gov.in/'],
  ] },
  { slug: 'other-government-exams', label: 'Other Government Exams', sources: [
    ['Delhi Subordinate Services Selection Board', 'https://dsssb.delhi.gov.in/'],
  ] },
  { slug: 'other-entrance-exams', label: 'Other Entrance Exams', sources: [['National Testing Agency', 'https://nta.ac.in/']] },
] as const;

export const examCategoryPath = (slug: string) => '/exams/category/' + encodeURIComponent(slug);

// This directory never fetches notification-backed data or claims an exam is supported.
export default function ExamDirectory() {
  const { categorySlug } = useParams();
  const category = EXAM_CATEGORIES.find(({ slug }) => slug === categorySlug);

  return (
    <section className="space-y-4">
      {categorySlug && <Link className="text-primary underline" to="/exams">All exam categories</Link>}
      <h1 className="type-h1">{category?.label ?? 'Select an examination category'}</h1>
      {!categorySlug ? (
        <ul className="grid gap-3 sm:grid-cols-3">
          {EXAM_CATEGORIES.map(({ slug, label }) => (
            <li key={slug}><Link className="card block font-semibold text-navy hover:border-primary" to={examCategoryPath(slug)}>{label}</Link></li>
          ))}
        </ul>
      ) : category ? (
        <div className="space-y-3">
        {category.slug === 'jee' && (
          <div className="card space-y-2">
            <p className="type-h4">JEE Main 2027 — Session 1 (January), online application</p>
            <p className="text-sm text-secondary">
              Document requirements researched from the official NTA Information Bulletin.
            </p>
            <Link className="btn-primary" to="/exams/jee-main/requirements">
              View JEE Main document requirements
            </Link>
          </div>
        )}
        <div className="card space-y-2">
          <p role="status">Exam checklists are currently unavailable here. Check your authority's official instructions.</p>
          <ul className="flex flex-wrap gap-3">
            {category.sources.map(([name, url]) => (
              <li key={url}><a className="text-primary underline" href={url} target="_blank" rel="noreferrer">{name} official site</a></li>
            ))}
          </ul>
        </div>
        </div>
      ) : (
        <p role="status">This examination category was not found. Choose one from the directory.</p>
      )}
      <Link className="text-primary underline" to="/tools">Independent document tools</Link>
    </section>
  );
}
