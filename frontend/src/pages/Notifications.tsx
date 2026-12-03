import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getNotifications, isNotFound } from '../api/client';
import type { ExamNotification } from '../types';
import { SkeletonRows, VerifiedBadge } from '../components/ui';

export default function Notifications() {
  const { recruitmentId } = useParams();
  const [items, setItems] = useState<ExamNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setItems([]);
    void (async () => {
      try {
        const data = await getNotifications(Number(recruitmentId));
        if (!cancelled) setItems(data.filter((notice) => notice.verified && notice.status === 'PUBLISHED' && !notice.demo));
      } catch (error) {
        if (!cancelled) setError(isNotFound(error) ? 'This recruitment is not available.' : 'Notifications could not be loaded.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [recruitmentId]);

  return (
    <div className="space-y-5">
      <h1 className="type-h1">Select the notification</h1>
      <p className="text-sm text-slate-600">
        Document rules differ between notifications of the same exam. Pick the exact notification you
        are applying under — its identifier is printed on the official notification PDF.
      </p>
      {!loading && items.length === 1 && items[0].verified && !items[0].demo && (
        <div className="rounded border border-info bg-info-subtle px-4 py-3 text-sm text-ink" role="note">
          Only one verified notification is available for this recruitment, and it is shown below.
          If your application is under a different notification, do not use these rules — use the{' '}
          <Link to="/tools/custom" className="font-medium text-primary underline">custom specification tool</Link>{' '}
          with your own notification instead.
        </div>
      )}
      {loading ? (
        <SkeletonRows rows={2} />
      ) : error ? (
        <div className="card text-sm text-danger" role="alert">{error}</div>
      ) : items.length === 0 ? (
        <div className="card">
          <p className="font-semibold text-slate-700">No published notification yet</p>
          <p className="mt-1 text-sm text-slate-500">
            A notification appears here only after it has been verified against the official source
            and published. Unverified notifications are never shown as official presets. Meanwhile, the{' '}
            <Link to="/tools/custom" className="font-medium text-brand-700 underline">custom specification tool</Link>{' '}
            lets you enter the rules from your notification yourself.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((n) => (
            <li key={n.id}>
              <Link to={`/notifications/${n.id}`} className="card block transition hover:border-brand-300 hover:bg-brand-50">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-brand-900">{n.title}</p>
                  <VerifiedBadge />
                </div>
                <p className="mt-1 text-sm text-slate-600">
                  Notification ID: {n.identifier} · Version {n.version}
                  {n.examYear ? ` · Recruitment year ${n.examYear}` : ''}
                </p>
                {n.publicationDate && (
                  <p className="mt-1 text-sm text-slate-500">Published: {n.publicationDate}</p>
                )}
                {(n.effectiveFrom || n.effectiveTo) && (
                  <p className="mt-1 text-sm text-slate-500">
                    Effective: {n.effectiveFrom ?? '—'} to {n.effectiveTo ?? '—'}
                  </p>
                )}
                {n.lastReviewedDate && (
                  <p className="mt-1 text-sm text-slate-500">Last reviewed: {n.lastReviewedDate}</p>
                )}
                {n.officialUrl && (
                  <p className="mt-1 text-sm text-slate-500">
                    Official notification source is recorded — its link is shown on the checklist page.
                  </p>
                )}
                <p className="mt-2 text-sm font-semibold text-primary">Use this notification →</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
