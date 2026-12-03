import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getAuthorities, getExaminations } from '../api/client';
import type { Authority, Examination } from '../types';
import { CATEGORIES } from '../types';
import { EmptyState, SkeletonRows } from '../components/ui';

// Directory links only: never used to construct examination or notification records.
const OFFICIAL_LINKS = {
  'Central Government': [
    { name: 'Staff Selection Commission', url: 'https://ssc.gov.in/' },
    { name: 'Union Public Service Commission', url: 'https://www.upsc.gov.in/' },
  ],
  Banking: [{ name: 'Institute of Banking Personnel Selection', url: 'https://www.ibps.in/' }],
  Railways: [{ name: 'Railway Recruitment Board, Chandigarh', url: 'https://www.rrbcdg.gov.in/' }],
  'Medical Entrance': [{ name: 'National Testing Agency (NEET)', url: 'https://neet.nta.nic.in/' }],
  'Engineering Entrance': [{ name: 'National Testing Agency (JEE Main)', url: 'https://jeemain.nta.nic.in/' }],
  'State Government': [
    { name: 'Tamil Nadu Public Service Commission', url: 'https://www.tnpsc.gov.in/' },
    { name: 'Telangana Public Service Commission', url: 'https://www.tgpsc.gov.in/' },
  ],
  'Other Competitive Examinations': [{ name: 'National Testing Agency', url: 'https://nta.ac.in/' }],
};

function safeOfficialUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const official = ['gov.in', 'nic.in', 'ibps.in', 'nta.ac.in'].some((root) =>
      host === root || host.endsWith('.' + root));
    return official && url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export default function Exams() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const authorityId = params.get('authorityId') ?? '';
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [authorities, setAuthorities] = useState<Authority[]>([]);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);
  const [searchText, setSearchText] = useState(query);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setCatalogError(false);
    void (async () => {
      const [exams, auths] = await Promise.allSettled([
        getExaminations({
          query: query || undefined,
          category: category || undefined,
          authorityId: authorityId ? Number(authorityId) : undefined,
        }),
        getAuthorities(),
      ]);
      if (cancelled) return;
      setExaminations(exams.status === 'fulfilled' ? exams.value : []);
      setAuthorities(auths.status === 'fulfilled' ? auths.value : []);
      setCatalogError(exams.status === 'rejected');
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [query, category, authorityId]);

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  const officialLinks = category
    ? OFFICIAL_LINKS[category as keyof typeof OFFICIAL_LINKS] ?? []
    : Object.values(OFFICIAL_LINKS).flat();
  const selectedAuthority = authorities.find((a) => a.id === Number(authorityId));
  const links = Array.from(new Map(
    (selectedAuthority?.websiteUrl && safeOfficialUrl(selectedAuthority.websiteUrl)
      ? [{ name: selectedAuthority.name, url: selectedAuthority.websiteUrl }]
      : category ? officialLinks : [
        ...officialLinks,
        ...authorities.flatMap((a) => a.websiteUrl && safeOfficialUrl(a.websiteUrl)
          ? [{ name: a.name, url: a.websiteUrl }]
          : []),
      ]).map((link) => [new URL(link.url).hostname, link]),
  ).values());

  return (
    <div className="space-y-5">
      <h1 className="type-h1">Select your examination</h1>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const next = new URLSearchParams(params);
          if (searchText.trim()) next.set('q', searchText.trim());
          else next.delete('q');
          setParams(next);
        }}
      >
        <input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search examinations"
          className="input flex-1"
          aria-label="Search examinations"
        />
        <button type="submit" className="btn-primary">Search</button>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setParam('category', '')}
          aria-pressed={!category}
          className={`chip ${!category ? 'border-primary bg-primary text-white' : 'border-line-strong bg-surface text-ink'}`}
        >
          All categories
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setParam('category', c)}
            aria-pressed={category === c}
            className={`chip ${category === c ? 'border-primary bg-primary text-white' : 'border-line-strong bg-surface text-ink'}`}
          >
            {c}
          </button>
        ))}
        <div className="ml-auto min-w-[220px]">
          <label className="label" htmlFor="authority-filter">Authority</label>
          <select
            id="authority-filter"
            value={authorityId}
            onChange={(e) => setParam('authorityId', e.target.value)}
            className="input"
          >
            <option value="">All authorities</option>
            {authorities.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <SkeletonRows rows={3} />
      ) : catalogError ? (
        <EmptyState title="Examination catalogue unavailable">
          <p role="alert">The catalogue could not be loaded. Try again later or check the official sites below.</p>
        </EmptyState>
      ) : examinations.length === 0 ? (
        <EmptyState title={query ? 'No matching examinations' : 'No published notifications yet'}>
          {!query && <p>Verified notifications are added here continuously</p>}
          {query && <p>Try a different name, abbreviation or filter.</p>}
          <p>
            Use the{' '}
            <Link to="/tools/custom" className="font-medium text-primary underline">custom specification tool</Link>{' '}
            with the exact rules from your official notification.
          </p>
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {examinations.map((exam) => (
            <li key={exam.id}>
              <Link to={`/exams/${exam.id}/recruitments`} className="card block transition hover:border-brand-300 hover:bg-brand-50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-brand-900">{exam.name}</p>
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  {exam.authorityName} · {exam.category}
                  {exam.code ? ` · ${exam.code}` : ''}
                </p>
                {exam.description && <p className="mt-1 text-sm text-slate-500">{exam.description}</p>}
                <p className="mt-2 text-sm font-semibold text-primary">
                  View details — recruitments and notifications →
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {links.length > 0 && (
        <section>
          <h2 className="text-base font-bold text-brand-900">Conducting authorities</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {links.map(({ name, url }) => (
              <li key={url} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-700">
                <a href={url} target="_blank" rel="noreferrer" className="font-medium text-primary underline">
                  {name} official site
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
