import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getAuthorities, getExaminations, lastCallWasDemo } from '../api/client';
import type { Authority, Examination } from '../types';
import { CATEGORIES } from '../types';
import { DemoBadge, EmptyState, SkeletonRows } from '../components/ui';

export default function Exams() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const authorityId = params.get('authorityId') ?? '';
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [authorities, setAuthorities] = useState<Authority[]>([]);
  const [loading, setLoading] = useState(true);
  const [demo, setDemo] = useState(false);
  const [searchText, setSearchText] = useState(query);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void (async () => {
      const [exams, auths] = await Promise.all([
        getExaminations({
          query: query || undefined,
          category: category || undefined,
          authorityId: authorityId ? Number(authorityId) : undefined,
        }),
        getAuthorities(),
      ]);
      if (cancelled) return;
      setExaminations(exams);
      setAuthorities(auths);
      setDemo(lastCallWasDemo());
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

      {demo && (
        <div className="rounded-lg border border-warning bg-warning-subtle px-4 py-3 text-sm text-warning-text">
          The specification server is not reachable, so you are seeing demonstration data. It is shown
          only so you can explore the interface — it is not a verified official preset.
        </div>
      )}

      {loading ? (
        <SkeletonRows rows={3} />
      ) : examinations.length === 0 ? (
        <EmptyState title="No examinations found">
          <p>
            Nothing matches your search. Try a different name, abbreviation or filter — or check the
            spelling against your official notification. Verified examinations are added as their
            official notifications are checked. You can still use the{' '}
            <Link to="/tools/custom" className="font-medium text-primary underline">custom specification tool</Link>{' '}
            with the exact rules from your own notification.
          </p>
        </EmptyState>
      ) : (
        <ul className="space-y-3">
          {examinations.map((exam) => (
            <li key={exam.id}>
              <Link to={`/exams/${exam.id}/recruitments`} className="card block transition hover:border-brand-300 hover:bg-brand-50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-brand-900">{exam.name}</p>
                  {exam.demo && <DemoBadge />}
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

      {authorities.length > 0 && (
        <section>
          <h2 className="text-base font-bold text-brand-900">Conducting authorities</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
            {authorities.map((a) => (
              <li key={a.id} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-700">
                {a.name} {a.demo && <DemoBadge />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
