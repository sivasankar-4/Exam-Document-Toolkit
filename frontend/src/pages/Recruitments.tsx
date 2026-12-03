import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getExamination, getRecruitments, lastCallWasDemo } from '../api/client';
import type { Examination, Recruitment } from '../types';
import { DemoBadge, SkeletonRows } from '../components/ui';

export default function Recruitments() {
  const { examinationId } = useParams();
  const [items, setItems] = useState<Recruitment[]>([]);
  const [exam, setExam] = useState<Examination | null>(null);
  const [loading, setLoading] = useState(true);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [data, examData] = await Promise.all([
        getRecruitments(Number(examinationId)),
        getExamination(Number(examinationId)).catch(() => null),
      ]);
      if (cancelled) return;
      setItems(data);
      setExam(examData);
      setDemo(lastCallWasDemo());
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [examinationId]);

  return (
    <div className="space-y-5">
      <Link to="/exams" className="text-sm font-medium text-brand-700 underline">← All examinations</Link>
      {exam && (
        <section className="card" aria-label="Examination details">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="type-h1">{exam.name}</h1>
            {exam.demo && <DemoBadge />}
          </div>
          <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            <div className="flex gap-2">
              <dt className="font-medium text-secondary">Authority:</dt>
              <dd className="text-ink">{exam.authorityName}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="font-medium text-secondary">Category:</dt>
              <dd className="text-ink">{exam.category}</dd>
            </div>
            {exam.code && (
              <div className="flex gap-2">
                <dt className="font-medium text-secondary">Code:</dt>
                <dd className="text-ink">{exam.code}</dd>
              </div>
            )}
          </dl>
          {exam.description && <p className="mt-2 text-sm text-secondary">{exam.description}</p>}
          <p className="mt-3 text-sm text-secondary">
            Now choose the recruitment below, then the exact notification — document rules are set
            per notification, and a different notification is never substituted silently.
          </p>
        </section>
      )}
      <h2 className="type-h2">Select the recruitment</h2>
      {demo && (
        <div className="rounded-lg border border-warning bg-warning-subtle px-4 py-3 text-sm text-warning-text">
          Showing demonstration data — the specification server is not reachable.
        </div>
      )}
      {loading ? (
        <SkeletonRows rows={2} />
      ) : items.length === 0 ? (
        <div className="card">
          <p className="font-semibold text-slate-700">No recruitments listed yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Recruitments appear here once a verified notification is published for this examination.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((r) => (
            <li key={r.id}>
              <Link to={`/recruitments/${r.id}/notifications`} className="card block transition hover:border-brand-300 hover:bg-brand-50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-brand-900">{r.name}</p>
                  {r.demo && <DemoBadge />}
                </div>
                {r.examYear && <p className="mt-1 text-sm text-slate-600">Year: {r.examYear}</p>}
                {r.description && <p className="mt-1 text-sm text-slate-500">{r.description}</p>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
