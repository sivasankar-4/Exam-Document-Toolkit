import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  adminChangePassword,
  adminFetch,
  adminLogin,
  adminLogout,
  isNotFound,
  isConflict,
  isTooManyRequests,
  isUnauthorized,
  hasAdminToken,
  setAdminUnauthorizedHandler,
} from '../api/client';
import type { ExamNotification } from '../types';
import { AdminEditors } from './AdminEditors';
import NotificationRecruitmentPicker from './NotificationRecruitmentPicker';
import { ImportEvidence, ImportEvidencePanel, type ImportPreview } from './NotificationImportEvidence';
import SourceSettings from './SourceSettings';
import { listSourceSettings, type SourceSetting } from './sourceSettingsApi';
import { Spinner } from '../components/ui';

// ---------------------------------------------------------------------------
// Admin login (Admin 01). No public registration; backend enforces auth.
// ---------------------------------------------------------------------------

export function AdminLogin() {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminLogin(username, password);
      navigate('/admin');
    } catch (err) {
      // Surface the server's message for bad credentials (401) and for
      // throttling lockouts (429) so the wait time is visible; anything
      // else is most likely the backend being unreachable.
      if ((isUnauthorized(err) || isTooManyRequests(err)) && err instanceof Error) {
        setError(err.message);
      } else {
        setError('Sign-in failed. Check the username and password, and that the backend is running.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="card space-y-4">
        <h1 className="type-h2">Administrator sign-in</h1>
        <p className="text-sm text-secondary">
          For specification administrators only. Applicants never need an account.
        </p>
        {error && <div className="rounded border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{error}</div>}
        <form onSubmit={(e) => void submit(e)} className="space-y-3">
          <div>
            <label className="label" htmlFor="admin-username">Username</label>
            <input id="admin-username" value={username} onChange={(e) => setUsername(e.target.value)} className="input" autoComplete="username" required />
          </div>
          <div>
            <label className="label" htmlFor="admin-password">Password</label>
            <div className="flex gap-2">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input flex-1"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="btn-secondary shrink-0"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="text-xs text-secondary">
          <Link to="/" className="text-primary underline">← Back to the applicant site</Link>
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Admin dashboard (Admin 02–10) — a separate sidebar application.
// ---------------------------------------------------------------------------

type Section =
  | 'overview'
  | 'authorities'
  | 'examinations'
  | 'recruitments'
  | 'notifications'
  | 'document-types'
  | 'requirements'
  | 'verification'
  | 'audit'
  | 'users'
  | 'source-settings'
  | 'settings';

const SECTIONS: Array<{ id: Section; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'authorities', label: 'Examination Authorities' },
  { id: 'examinations', label: 'Examinations' },
  { id: 'recruitments', label: 'Recruitments' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'document-types', label: 'Document Types' },
  { id: 'requirements', label: 'Requirements' },
  { id: 'verification', label: 'Verification Queue' },
  { id: 'audit', label: 'Audit History' },
  { id: 'users', label: 'Admin Users' },
  { id: 'source-settings', label: 'Source Settings' },
  { id: 'settings', label: 'Settings' },
];

interface NotificationForm {
  recruitmentId: string;
  identifier: string;
  title: string;
  examYear: string;
  version: string;
  officialUrl: string;
  publicationDate: string;
}

const EMPTY_FORM: NotificationForm = {
  recruitmentId: '', identifier: '', title: '', examYear: '', version: '1.0', officialUrl: '', publicationDate: '',
};

interface AuditLogRow {
  id: number;
  actor: string;
  action: string;
  entityType: string;
  entityId: number | null;
  details: string | null;
  createdAt: string | null;
}

interface AdminUserRow {
  id: number;
  username: string;
  displayName: string | null;
  enabled: boolean;
  roles: string[];
}

function Overview({ notifications }: { notifications: ExamNotification[] }) {
  const [counts, setCounts] = useState<{ authorities: number; examinations: number } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [auths, exams] = await Promise.all([
          adminFetch<unknown[]>('/admin/authorities'),
          adminFetch<unknown[]>('/admin/examinations'),
        ]);
        if (!cancelled) setCounts({ authorities: auths.length, examinations: exams.length });
      } catch {
        if (!cancelled) setCounts(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const published = notifications.filter((n) => n.status === 'PUBLISHED').length;
  const drafts = notifications.filter((n) => n.status === 'DRAFT').length;
  const pending = notifications.filter((n) => n.status === 'DRAFT' || n.status === 'VERIFIED').length;
  const stats: Array<[string, number | string]> = [
    ['Examination authorities', counts?.authorities ?? '—'],
    ['Examinations', counts?.examinations ?? '—'],
    ['Notifications (all versions)', notifications.length],
    ['Published verified presets', published],
    ['Draft notifications', drafts],
    ['Pending verification / publication', pending],
  ];
  return (
    <section className="space-y-4">
      <h2 className="type-h3">Overview</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map(([label, value]) => (
          <div key={label} className="card">
            <p className="text-2xl font-semibold text-navy">{value}</p>
            <p className="mt-1 text-sm text-secondary">{label}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-secondary">
        A notification becomes public only after an official source is attached, verification is
        recorded as VERIFIED, and an administrator publishes it. A future-dated notice stays hidden
        until midnight India time on its official publication date. Published rules are never silently
        overwritten — a corrected notification is a new version, and the old one is superseded.
      </p>
    </section>
  );
}

function AuditHistory() {
  const [rows, setRows] = useState<AuditLogRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'forbidden' | 'error'>('loading');
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const data = await adminFetch<AuditLogRow[]>('/admin/audit-logs');
        if (!cancelled) {
          setRows(data);
          setState('ready');
        }
      } catch (err) {
        if (cancelled) return;
        setState(err instanceof Error && /403|forbidden/i.test(err.message) ? 'forbidden' : 'error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  if (state === 'loading') return <Spinner label="Loading audit history…" />;
  if (state === 'forbidden') {
    return (
      <div className="card text-sm text-secondary">
        Audit history is restricted to administrators with the ADMIN role on the backend. Your
        account does not have that role, so the server refused the request — this is the backend
        enforcing permissions, not a page error.
      </div>
    );
  }
  if (state === 'error') {
    return <div className="card text-sm text-danger">The audit history could not be loaded. Check that the backend is running and try again.</div>;
  }
  return (
    <section className="space-y-3">
      <h2 className="type-h3">Audit history</h2>
      <p className="text-sm text-secondary">Read-only. Every administrative change is recorded by the backend.</p>
      {rows.length === 0 ? (
        <div className="card text-sm text-secondary">No audit entries yet.</div>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line bg-surface">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-secondary">
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Actor</th>
                <th className="px-3 py-2 font-medium">Action</th>
                <th className="px-3 py-2 font-medium">Entity</th>
                <th className="px-3 py-2 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className="px-3 py-2 whitespace-nowrap">{r.createdAt ?? '—'}</td>
                  <td className="px-3 py-2">{r.actor}</td>
                  <td className="px-3 py-2">{r.action}</td>
                  <td className="px-3 py-2">{r.entityType}{r.entityId != null ? ` #${r.entityId}` : ''}</td>
                  <td className="px-3 py-2">{r.details ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AdminUsers() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'forbidden' | 'error'>('loading');
  const [form, setForm] = useState({ username: '', password: '', displayName: '', role: 'EDITOR' });
  const [formError, setFormError] = useState<string | null>(null);
  const [formDone, setFormDone] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await adminFetch<AdminUserRow[]>('/admin/users');
      setUsers(data);
      setState('ready');
    } catch (err) {
      setState(err instanceof Error && /403|forbidden/i.test(err.message) ? 'forbidden' : 'error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormDone(false);
    try {
      await adminFetch('/admin/users', {
        method: 'POST',
        body: JSON.stringify({
          username: form.username,
          password: form.password,
          displayName: form.displayName || null,
          role: form.role,
        }),
      });
      setForm({ username: '', password: '', displayName: '', role: 'EDITOR' });
      setFormDone(true);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'The user could not be created.');
    }
  }

  if (state === 'loading') return <Spinner label="Loading admin users…" />;
  if (state === 'forbidden') {
    return (
      <div className="card text-sm text-secondary">
        Admin user management is restricted to administrators with the ADMIN role on the backend.
        Your account does not have that role, so the server refused the request.
      </div>
    );
  }
  if (state === 'error') {
    return <div className="card text-sm text-danger">The admin user list could not be loaded. Check that the backend is running and try again.</div>;
  }
  return (
    <section className="space-y-4">
      <h2 className="type-h3">Admin users</h2>
      <p className="text-sm text-secondary">
        Least-privilege: give EDITOR to people who prepare and verify specifications, and ADMIN
        only to people who publish and manage users. The backend enforces these roles — this page
        is not the security boundary.
      </p>
      {users.length === 0 ? (
        <div className="card text-sm text-secondary">No admin users returned by the server.</div>
      ) : (
        <ul className="space-y-2">
          {users.map((u) => (
            <li key={u.id} className="card flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-ink">{u.username}</p>
                <p className="text-sm text-secondary">
                  {u.displayName ?? '—'} · Roles: {u.roles.join(', ') || '—'} · {u.enabled ? 'Enabled' : 'Disabled'}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => void create(e)} className="card space-y-3">
        <h3 className="type-h4">Create an admin user</h3>
        {formError && <div className="rounded border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{formError}</div>}
        {formDone && <p className="text-sm text-success" role="status">✓ User created.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="new-user-username">Username</label>
            <input id="new-user-username" className="input" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="new-user-password">Password (at least 14 characters)</label>
            <input id="new-user-password" type="password" className="input" required minLength={14} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="new-user-display">Display name (optional)</label>
            <input id="new-user-display" className="input" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          </div>
          <div>
            <label className="label" htmlFor="new-user-role">Role</label>
            <select id="new-user-role" className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="EDITOR">EDITOR</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>
        </div>
        <button type="submit" className="btn-primary">Create user</button>
      </form>
    </section>
  );
}

function ChangePassword({ onDone }: { onDone: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await adminChangePassword(currentPassword, newPassword);
      // The server revoked every session; sign in again with the new password.
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The password could not be changed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="type-h3">Settings</h2>
      <form onSubmit={(e) => void submit(e)} className="card space-y-3">
        <h3 className="type-h4">Change your password</h3>
        <p className="text-sm text-secondary">
          At least 14 characters. Changing it signs out every session, including this one —
          you will sign in again with the new password.
        </p>
        {error && <div className="rounded border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{error}</div>}
        <div>
          <label className="label" htmlFor="change-current-password">Current password</label>
          <input id="change-current-password" type="password" className="input" required
            autoComplete="current-password" value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="change-new-password">New password (at least 14 characters)</label>
          <input id="change-new-password" type="password" className="input" required minLength={14}
            autoComplete="new-password" value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="change-confirm-password">Confirm new password</label>
          <input id="change-confirm-password" type="password" className="input" required minLength={14}
            autoComplete="new-password" value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Changing…' : 'Change password'}
        </button>
      </form>
    </section>
  );
}

export function AdminDashboard() {
  const navigate = useNavigate();
  const [section, setSection] = useState<Section>('overview');
  const [notifications, setNotifications] = useState<ExamNotification[]>([]);
  const [sourceSettings, setSourceSettings] = useState<SourceSetting[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<NotificationForm>(EMPTY_FORM);
  const [verifyNotes, setVerifyNotes] = useState<Record<number, string>>({});
  const [importUpload, setImportUpload] = useState<{ file: File; preview: ImportPreview } | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const [savedEvidence, setSavedEvidence] = useState<{
    noticeId: number; preview?: ImportPreview; loading?: boolean; error?: string;
  } | null>(null);
  const [editingDraft, setEditingDraft] = useState<ExamNotification | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await adminFetch<ExamNotification[]>('/admin/notifications');
      setNotifications(data);
      setOffline(false);
    } catch (err) {
      // A 401 is handled by the unauthorized handler (back to login);
      // it is not "backend offline".
      if (!isUnauthorized(err)) setOffline(true);
    }
  }, []);

  useEffect(() => {
    if (!hasAdminToken()) {
      navigate('/admin/login');
      return;
    }
    // Expired/revoked token anywhere in the dashboard: back to login.
    setAdminUnauthorizedHandler(() => navigate('/admin/login'));
    void load();
    return () => setAdminUnauthorizedHandler(null);
  }, [load, navigate]);

  useEffect(() => {
    if (!hasAdminToken()) return;
    const controller = new AbortController();
    void listSourceSettings(controller.signal)
      .then((settings) => {
        if (!controller.signal.aborted) setSourceSettings(settings);
      })
      .catch(() => {
        // Fail closed without making a failed or unavailable settings endpoint block the dashboard.
        if (!controller.signal.aborted) setSourceSettings(null);
      });
    return () => controller.abort();
  }, []);

  function saveSourceInList(updated: SourceSetting) {
    setSourceSettings((current) => {
      if (current === null) return null;
      return current.some((setting) => setting.id === updated.id)
        ? current.map((setting) => setting.id === updated.id ? updated : setting)
        : [...current, updated];
    });
  }

  async function act(path: string, init?: RequestInit) {
    setError(null);
    try {
      await adminFetch(path, init);
      await load();
    } catch (err) {
      if (isConflict(err)) await load();
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  async function previewNotification(file: File | undefined) {
    if (!file) return;
    setImportUpload(null);
    setError(null);
    setDraftSaved(false);
    setPreviewBusy(true);
    // Replacing the upload also clears values copied from an earlier PDF.
    setForm((current) => ({ ...EMPTY_FORM, version: current.version }));
    try {
      const data = new FormData();
      data.set('file', file);
      const preview = await adminFetch<ImportPreview>('/admin/notifications/import-preview', {
        method: 'POST', body: data,
      });
      setImportUpload({ file, preview });
      setForm((current) => ({
        ...current,
        identifier: preview.fields.identifier?.value ?? '',
        title: preview.fields.title?.value ?? '',
        publicationDate: preview.fields.publicationDate?.value ?? '',
        examYear: preview.fields.examYear?.value ?? '',
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The PDF could not be read.');
    } finally {
      setPreviewBusy(false);
    }
  }

  async function showSavedEvidence(notice: ExamNotification) {
    setSavedEvidence({ noticeId: notice.id, loading: true });
    try {
      const preview = await adminFetch<ImportPreview>(`/admin/notifications/${notice.id}/import-evidence`);
      setSavedEvidence((current) => current?.noticeId === notice.id ? { noticeId: notice.id, preview } : current);
    } catch (err) {
      setSavedEvidence((current) => current?.noticeId === notice.id ? {
        noticeId: notice.id,
        error: isNotFound(err) ? 'No PDF import evidence is saved for this notification.'
          : 'PDF import evidence could not be loaded.',
      } : current);
    }
  }

  function startDraftEdit(notice: ExamNotification) {
    setError(null);
    setDraftSaved(false);
    setImportUpload(null);
    setEditingDraft(notice);
    setForm({
      recruitmentId: String(notice.recruitmentId),
      identifier: notice.identifier,
      title: notice.title,
      examYear: notice.examYear?.toString() ?? '',
      version: notice.version,
      officialUrl: notice.officialUrl ?? '',
      publicationDate: notice.publicationDate ?? '',
    });
  }

  async function createNotification(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDraftSaved(false);
    setSavingDraft(true);
    try {
      const draft = {
        recruitmentId: Number(form.recruitmentId),
        identifier: form.identifier,
        title: form.title,
        examYear: form.examYear ? Number(form.examYear) : null,
        version: form.version,
        publicationDate: form.publicationDate || null,
        effectiveFrom: editingDraft?.effectiveFrom ?? null,
        effectiveTo: editingDraft?.effectiveTo ?? null,
        officialUrl: form.officialUrl || null,
      };
      if (importUpload) {
        const data = new FormData();
        data.set('file', importUpload.file);
        data.set('draft', new Blob([JSON.stringify(draft)], { type: 'application/json' }));
        await adminFetch('/admin/notifications/import-draft', { method: 'POST', body: data });
      } else {
        await adminFetch(editingDraft ? `/admin/notifications/${editingDraft.id}` : '/admin/notifications', {
          method: editingDraft ? 'PUT' : 'POST', body: JSON.stringify(draft),
        });
      }
      setForm(EMPTY_FORM);
      setEditingDraft(null);
      setImportUpload(null);
      setDraftSaved(true);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The draft could not be saved.');
    } finally {
      setSavingDraft(false);
    }
  }

  async function signOut() {
    await adminLogout();
    navigate('/admin/login');
  }

  if (offline) {
    return (
      <div className="mx-auto max-w-reading px-4 py-10">
        <div className="card space-y-3">
          <h1 className="type-h2">Admin dashboard</h1>
          <div className="rounded border border-warning bg-warning-subtle px-4 py-3 text-sm text-ink" role="alert">
            <strong>Backend offline.</strong> The specification API could not be reached, so
            specification management is unavailable. Start the backend (see the project README) and
            reload this page. No demonstration data is used in the admin platform.
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={() => void load()}>Retry</button>
            <button type="button" className="btn-secondary" onClick={() => void signOut()}>Sign out</button>
          </div>
        </div>
      </div>
    );
  }

  function notificationCard(n: ExamNotification) {
    return (
      <div key={n.id} className="card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-bold text-brand-900">{n.title}</p>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-700">{n.status}</span>
        </div>
        <p className="mt-1 text-sm text-slate-600">
          ID: {n.identifier} · Version {n.version} · Recruitment #{n.recruitmentId}
        </p>
        <p className="mt-1 text-sm text-secondary">
          Official publication date: {n.publicationDate ?? 'Not recorded'}
        </p>
        {(n.status === 'DRAFT' || n.status === 'VERIFIED') && section === 'notifications' && (
          <button type="button" className="btn-secondary mt-2" disabled={savingDraft || previewBusy} onClick={() => startDraftEdit(n)}>
            {n.status === 'VERIFIED' ? 'Edit verified details' : 'Edit draft details'}
          </button>
        )}
        <button type="button" className="btn-secondary mt-2 ml-2"
          aria-expanded={savedEvidence?.noticeId === n.id}
          onClick={() => savedEvidence?.noticeId === n.id ? setSavedEvidence(null) : void showSavedEvidence(n)}>
          {savedEvidence?.noticeId === n.id ? 'Hide PDF evidence' : 'View PDF evidence'}
        </button>
        {savedEvidence?.noticeId === n.id && (
          <div className="mt-3 rounded border border-line p-3">
            {savedEvidence.loading && <p role="status" className="text-sm text-secondary">Loading PDF evidence.</p>}
            {savedEvidence.error && <p role="status" className="text-sm text-secondary">{savedEvidence.error}</p>}
            {savedEvidence.preview && <ImportEvidencePanel preview={savedEvidence.preview} />}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor={`verify-notes-${n.id}`}>Verification notes for {n.title}</label>
          <input
            id={`verify-notes-${n.id}`}
            placeholder="Verification notes (source, page…)"
            value={verifyNotes[n.id] ?? ''}
            onChange={(e) => setVerifyNotes({ ...verifyNotes, [n.id]: e.target.value })}
            className="input max-w-xs"
          />
          <button type="button" className="btn-secondary"
            disabled={n.contentRevision === undefined || n.status === 'SUPERSEDED'}
            onClick={() => void act(`/admin/notifications/${n.id}/verify`, {
              method: 'POST',
              body: JSON.stringify({ outcome: 'VERIFIED', notes: verifyNotes[n.id] ?? '', contentRevision: n.contentRevision }),
            })}>
            Record VERIFIED
          </button>
          <button type="button" className="btn-secondary"
            disabled={n.contentRevision === undefined || n.status === 'SUPERSEDED'}
            onClick={() => void act(`/admin/notifications/${n.id}/verify`, {
              method: 'POST',
              body: JSON.stringify({ outcome: 'NEEDS_REVIEW', notes: verifyNotes[n.id] ?? '', contentRevision: n.contentRevision }),
            })}>
            Mark NEEDS REVIEW
          </button>
          <button type="button" className="btn-primary" disabled={n.status !== 'VERIFIED' || !n.verified}
            onClick={() => void act(`/admin/notifications/${n.id}/publish`, { method: 'POST' })}>
            Publish or schedule
          </button>
          <button type="button" className="btn-secondary"
            onClick={() => void act(`/admin/notifications/${n.id}/supersede`, { method: 'POST' })}>
            Supersede
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Verify and publish require an official publication date and an HTTPS notice URL from
          the issuing authority or an accepted official government or IBPS site.
          Publishing also requires an administrator. An approved future-dated notice appears at
          midnight India time on its official date. Edit this
          notification's document requirements and attach its official sources in the Requirements
          section.
        </p>
      </div>
    );
  }

  const queue = notifications.filter((n) => n.status === 'DRAFT' || n.status === 'VERIFIED');

  return (
    <div className="mx-auto flex w-full max-w-content flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:gap-6 lg:px-8">
      <aside className="shrink-0 lg:w-60">
        <div className="lg:sticky lg:top-4">
          <div className="flex items-center gap-2 px-1 py-2">
            <span className="flex h-9 w-9 items-center justify-center rounded bg-navy text-base font-bold text-white">E</span>
            <span className="leading-tight">
              <span className="block text-sm font-bold text-navy">Specification Admin</span>
              <span className="block text-[11px] text-secondary">Separate from the applicant site</span>
            </span>
          </div>
          <nav className="mt-2 flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible" aria-label="Admin">
            {SECTIONS.filter((s) => s.id !== 'source-settings' || sourceSettings !== null).map((s) => (
              <button
                key={s.id}
                type="button"
                aria-current={section === s.id ? 'page' : undefined}
                onClick={() => setSection(s.id)}
                className={`whitespace-nowrap rounded px-3 py-2 text-left text-sm font-semibold transition-colors duration-150 lg:whitespace-normal ${
                  section === s.id ? 'bg-navy text-white' : 'text-ink hover:bg-primary-subtle'
                }`}
              >
                {s.label}
              </button>
            ))}
          </nav>
          <button type="button" className="btn-secondary mt-2 w-full" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1 space-y-6 py-2">
        {error && <div className="rounded border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger" role="alert">{error}</div>}

        {section === 'overview' && <Overview notifications={notifications} />}

        {section === 'authorities' && <AdminEditors notifications={notifications} section="authorities" />}
        {section === 'examinations' && <AdminEditors notifications={notifications} section="examinations" />}
        {section === 'recruitments' && <AdminEditors notifications={notifications} section="recruitments" />}
        {section === 'document-types' && <AdminEditors notifications={notifications} section="document-types" />}
        {section === 'requirements' && <AdminEditors notifications={notifications} section="requirements" onContentSaved={load} />}

        {section === 'source-settings' && sourceSettings !== null && (
          <SourceSettings settings={sourceSettings} onSaved={saveSourceInList} onAccessDenied={() => {
            setSourceSettings(null);
            setSection('overview');
          }} />
        )}

        {section === 'notifications' && (
          <>
            <section className="card">
              <h2 className="type-h3">{editingDraft ? 'Edit notification' : 'Create notification (starts as DRAFT)'}</h2>
              <p className="mt-1 text-sm text-slate-600">
                A notification becomes public only after: official source attached (Requirements
                section) → verification recorded as VERIFIED → published by an administrator.
                Nothing here invents specification values.
              </p>
              {editingDraft?.status === 'VERIFIED' && (
                <p className="mt-2 text-sm text-secondary">Changing verified details returns this notice to DRAFT for a fresh review.</p>
              )}
              {!editingDraft && (
                <div className="mt-3 space-y-3 rounded border border-line p-3">
                  <h3 className="type-h4">Import assistant</h3>
                  <p className="text-sm text-secondary">
                    Select an official PDF (up to 8 MB). It is sent to the configured server for
                    text extraction. Previewing it does not create a saved notification. If you
                    save the notification, the database stores extracted details and evidence, not
                    the original PDF.
                    Choose the matching recruitment and enter the official source URL before saving.
                  </p>
                  <label className="label" htmlFor="notif-import-file">Official notification PDF</label>
                  <input id="notif-import-file" type="file" className="input" accept="application/pdf,.pdf"
                    disabled={previewBusy || savingDraft}
                    onChange={(e) => {
                      const file = e.currentTarget.files?.[0];
                      e.currentTarget.value = '';
                      void previewNotification(file);
                    }} />
                  {previewBusy && <p className="text-sm text-secondary" role="status">Reading the PDF.</p>}
                  {importUpload && (
                    <>
                      <p className="text-sm text-ink">{importUpload.file.name}</p>
                      <ImportEvidencePanel preview={importUpload.preview} />
                      <button type="button" className="btn-secondary" disabled={savingDraft} onClick={() => {
                        setImportUpload(null);
                        setForm(EMPTY_FORM);
                      }}>Clear import</button>
                    </>
                  )}
                </div>
              )}
              {draftSaved && <p className="mt-3 text-sm text-success" role="status">Draft saved. Nothing was published.</p>}
              <form onSubmit={(e) => void createNotification(e)} className="mt-3 grid gap-3 sm:grid-cols-3">
                <NotificationRecruitmentPicker key={editingDraft?.id ?? 'new'}
                  value={form.recruitmentId} examName={importUpload?.preview.fields.examName?.value}
                  onChange={(recruitmentId) => setForm((current) => ({ ...current, recruitmentId }))} />
                <div>
                  <label className="label" htmlFor="notif-identifier">Notification identifier</label>
                  <input id="notif-identifier" value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} className="input" required placeholder="e.g. Advt No. from the PDF" />
                  {importUpload && <ImportEvidence field={importUpload.preview.fields.identifier} />}
                </div>
                <div>
                  <label className="label" htmlFor="notif-version">Toolkit version (internal)</label>
                  <input id="notif-version" value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} className="input" required />
                </div>
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="notif-title">Title</label>
                  <input id="notif-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input" required />
                  {importUpload && <ImportEvidence field={importUpload.preview.fields.title} />}
                </div>
                <div>
                  <label className="label" htmlFor="notif-year">Exam year</label>
                  <input id="notif-year" value={form.examYear} onChange={(e) => setForm({ ...form, examYear: e.target.value })} className="input" inputMode="numeric" pattern="[0-9]{4}" />
                  {importUpload && <ImportEvidence field={importUpload.preview.fields.examYear} />}
                </div>
                <div>
                  <label className="label" htmlFor="notif-publication-date">Official publication date</label>
                  <input id="notif-publication-date" type="date" value={form.publicationDate}
                    onChange={(e) => setForm({ ...form, publicationDate: e.target.value })} className="input" />
                  {importUpload && <ImportEvidence field={importUpload.preview.fields.publicationDate} />}
                </div>
                <div className="sm:col-span-3">
                  <label className="label" htmlFor="notif-url">Official notification URL</label>
                  <input id="notif-url" value={form.officialUrl} onChange={(e) => setForm({ ...form, officialUrl: e.target.value })} className="input" placeholder="https://…" type="url" required={Boolean(importUpload)} />
                </div>
                <div>
                  <button type="submit" className="btn-primary" disabled={previewBusy || savingDraft}>
                    {savingDraft ? 'Saving draft.' : editingDraft ? 'Save changes' : 'Create draft'}
                  </button>
                  {editingDraft && <button type="button" className="btn-secondary mt-2" disabled={savingDraft}
                    onClick={() => { setEditingDraft(null); setForm(EMPTY_FORM); }}>Cancel editing</button>}
                </div>
              </form>
            </section>

            <section className="space-y-3">
              <h2 className="type-h3">Notifications</h2>
              {notifications.length === 0 ? (
                <div className="card text-sm text-slate-600">
                  No notifications yet. The catalogue is empty until an administrator creates and
                  verifies specifications from official notifications.
                </div>
              ) : (
                notifications.map(notificationCard)
              )}
            </section>
          </>
        )}

        {section === 'verification' && (
          <section className="space-y-3">
            <h2 className="type-h3">Verification queue</h2>
            <p className="text-sm text-secondary">
              Notifications in DRAFT or VERIFIED state that still need a verification decision or
              publication. Record the outcome against the official source, with notes naming the
              source and page.
            </p>
            {queue.length === 0 ? (
              <div className="card text-sm text-secondary">
                Nothing is waiting. Every notification is either published or superseded.
              </div>
            ) : (
              queue.map(notificationCard)
            )}
          </section>
        )}

        {section === 'audit' && <AuditHistory />}
        {section === 'users' && <AdminUsers />}

        {section === 'settings' && <ChangePassword onDone={() => navigate('/admin/login')} />}
      </div>
    </div>
  );
}
