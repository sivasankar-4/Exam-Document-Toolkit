import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { EXAM_PROFILE_META } from '../modelB/profileMeta';
import { EXAM_CATEGORIES, categoryHasChecklists, examCategoryHref } from './ExamDirectory';
import { StepDownloadIcon, StepFindIcon, StepPrepareIcon } from '../components/ToolIcons';
import { TOOLS } from './toolCards';

const FAQS = [
  {
    q: 'Why did my file fail, and how can I fix it?',
    a: 'Check the failed row for the required format, size or dimensions. On an exam checklist, open Details. Correct the file and check it again before submitting.',
  },
  {
    q: 'How long are drafts kept, and how do I delete them?',
    a: 'Drafts expire 30 days after the last save. Each expired draft is cleared when you next open My Drafts or that exam’s checklist. To remove it sooner, open My Drafts and choose Delete or Delete all drafts.',
  },
  {
    q: 'What if the official notice differs from the checklist?',
    a: 'Follow the latest official notice and any corrections from the exam authority. Open the source in Details to compare the instructions for your exam and year.',
  },
  {
    q: 'Are files I prepare for my application uploaded?',
    a: 'No. The applicant tools process them on this device. If you save a draft, its files and checklist confirmations are stored in this browser on this device.',
  },
  {
    q: 'Where do the file requirements come from?',
    a: 'We use and review the official instructions for each exam. If a requirement has not been checked, we do not show it as an official preset.',
  },
  {
    q: 'Does a pass mean the exam authority will accept my file?',
    a: 'A pass covers only the checks shown. It does not guarantee acceptance. Check the current official notice.',
  },
];

const quickPaths = ['/tools/photo', '/tools/signature', '/tools/pdf'];
const quickTools = TOOLS.filter(tool => quickPaths.includes(tool.to));
const otherTools = TOOLS.filter(tool => !quickPaths.includes(tool.to));

function ExamSearch() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const term = normalize(query);
  const matches = term ? EXAM_PROFILE_META.filter(({ examName, slug }) =>
    normalize(examName).includes(term) || normalize(slug).includes(term)) : [];

  return (
    <div role="search" aria-label="Exam checklists" className="mx-auto mt-4 max-w-lg text-left">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-secondary" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
          </svg>
          <input type="search" className="input pl-10" aria-label="Search exams"
            placeholder="Search exams" autoComplete="off" value={query}
            onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === 'Escape') setQuery('');
              if (event.key === 'Enter' && matches.length === 1) navigate('/exams/' + matches[0].slug);
            }}
          />
        </div>
        {!matches.length && <Link to="/exams" className="btn-primary shrink-0">All exams</Link>}
      </div>
      <p role="status" className={query.trim() && !matches.length ? 'mt-2 text-sm text-secondary' : 'sr-only'}>
        {query.trim() && (matches.length
          ? `${matches.length} matching ${matches.length === 1 ? 'checklist' : 'checklists'}`
          : 'No matching checklist. Try the exam abbreviation or browse all exams.')}
      </p>
      {matches.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded border border-line bg-surface">
          {matches.map(({ slug, examName }) => (
            <li key={slug}>
              <Link className="flex min-h-[44px] items-center px-3 py-2 font-semibold text-primary hover:bg-primary-subtle"
                to={'/exams/' + slug}>{examName}</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="border-b border-line pb-10 pt-4 text-center">
        <h1 className="type-display mx-auto max-w-3xl">
          Prepare Documents for Supported Exams
        </h1>
        <p className="type-body-lg mx-auto mt-4 hidden max-w-2xl text-secondary sm:block">
          Find your exam, check its requirements and prepare your documents.
        </p>
        <ExamSearch />
        <div className="mx-auto mt-3 grid max-w-lg grid-cols-3 gap-2">
          {quickTools.map(tool => (
            <Link key={tool.to} to={tool.to} title={tool.text} className="btn-secondary px-1">
              {tool.title}
            </Link>
          ))}
        </div>
        <p className="mt-3 text-xs text-secondary">
          No applicant account needed. Application files are processed on this device.
        </p>
      </section>

      <section aria-labelledby="home-categories">
        <h2 id="home-categories" className="type-h3">Examination categories</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {EXAM_CATEGORIES.filter(c => categoryHasChecklists(c.slug)).map(({ slug, label, icon: Icon }) => (
              <Link
                key={label}
                to={examCategoryHref(slug)}
                className="card flex flex-col items-center text-center text-lg font-bold text-navy transition-colors duration-150 hover:border-primary hover:bg-primary-subtle"
              >
                <Icon />
                {label}
              </Link>

          ))}
        </div>
      </section>

      <section aria-labelledby="home-how">
        <h2 id="home-how" className="type-h3">How it works</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            { title: '1. Choose your exam', text: 'For supported exams, see the document checklist on one page.', icon: StepFindIcon },
            { title: '2. Prepare your documents', text: 'Use the exam checklist to prepare your files on this device.', icon: StepPrepareIcon },
            { title: '3. Check and download', text: 'See which files pass or need changes. Download files one by one or all ready files in one ZIP.', icon: StepDownloadIcon },
          ].map((step) => (
            <li key={step.title} className="card">
              <step.icon />
              <p className="type-h4">{step.title}</p>
              <p className="mt-1 text-sm text-secondary">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="home-tools">
        <div className="flex items-center justify-between gap-2">
          <h2 id="home-tools" className="type-h3">More document tools</h2>
          <Link to="/tools" className="btn-ghost shrink-0">All tools</Link>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {otherTools.map((tool) => (
            <Link key={tool.title} to={tool.to} className="card transition-colors duration-150 hover:border-primary hover:bg-primary-subtle">
              <tool.icon />
              <p className="type-h4">{tool.title}</p>
              <p className="mt-1 text-sm text-secondary">{tool.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section id="faq" aria-labelledby="home-faq" tabIndex={-1} className="scroll-mt-20">
        <h2 id="home-faq" className="type-h3">Frequently asked questions</h2>
        <div className="mt-3 space-y-3">
          {FAQS.map((faq) => (
            <details key={faq.q} className="card">
              <summary className="cursor-pointer font-semibold text-navy">{faq.q}</summary>
              <p className="mt-2 text-sm text-secondary">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
