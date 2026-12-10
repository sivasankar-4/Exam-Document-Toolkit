import { useCallback, useEffect, useRef, useState } from 'react';
import { adminFetch } from '../api/client';
import { CATEGORIES, formatBytes } from '../types';
import type {
  Authority,
  DocumentTypeInfo,
  ExamNotification,
  Examination,
  OfficialSource,
  Recruitment,
  RequirementDto,
} from '../types';

/**
 * Admin editors for the specification catalogue (Phase 6).
 *
 * Every form field mirrors the backend request DTOs exactly:
 *  - AuthorityController.AuthorityRequest        POST/PUT /api/admin/authorities[/{id}]
 *  - ExaminationController.ExaminationRequest    POST/PUT /api/admin/examinations[/{id}]
 *  - RecruitmentController.RecruitmentRequest    POST/PUT /api/admin/recruitments[/{id}]
 *  - SpecificationController.DocumentTypeRequest POST/PUT /api/admin/document-types[/{id}]
 *  - SpecificationController.RequirementRequest  POST /api/admin/notifications/{id}/requirements,
 *                                                PUT  /api/admin/requirements/{id}
 *  - NotificationController.SourceRequest        POST /api/admin/notifications/{id}/sources
 * Lists use the admin list endpoints where they exist and the public list
 * endpoints otherwise (examinations, recruitments by examination, document
 * types) — the backend exposes no admin list-all for those.
 */

const errMsg = (err: unknown): string => (err instanceof Error ? err.message : 'Request failed.');
const orNull = (s: string): string | null => (s.trim() ? s.trim() : null);
const numOrNull = (s: string): number | null => (s.trim() ? Number(s) : null);
const str = (v: string | number | null | undefined): string => (v == null ? '' : String(v));

function LocalError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <div className="mt-2 rounded-lg border border-danger bg-danger-subtle px-3 py-2 text-sm text-danger">{error}</div>
  );
}

function TextField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  placeholder?: string;
  numeric?: boolean;
  hint?: string;
}) {
  return (
    <div>
      <label className="label">{props.label}</label>
      <input
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="input"
        required={props.required}
        placeholder={props.placeholder}
        inputMode={props.numeric ? 'numeric' : undefined}
      />
      {props.hint && <p className="mt-1 text-xs text-slate-500">{props.hint}</p>}
    </div>
  );
}

function CheckField(props: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex items-start gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={props.value}
        onChange={(e) => props.onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4"
      />
      <span>
        {props.label}
        {props.hint && <span className="block text-xs text-slate-500">{props.hint}</span>}
      </span>
    </label>
  );
}

// ---------------------------------------------------------------- Authorities

interface AuthorityForm { name: string; shortName: string; websiteUrl: string; description: string }
const EMPTY_AUTHORITY: AuthorityForm = { name: '', shortName: '', websiteUrl: '', description: '' };

function AuthoritiesEditor({ items, onSaved }: { items: Authority[]; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState<AuthorityForm>(EMPTY_AUTHORITY);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body = {
      name: form.name,
      shortName: orNull(form.shortName),
      websiteUrl: orNull(form.websiteUrl),
      description: orNull(form.description),
    };
    try {
      if (editingId == null) {
        await adminFetch('/admin/authorities', { method: 'POST', body: JSON.stringify(body) });
      } else {
        await adminFetch(`/admin/authorities/${editingId}`, { method: 'PUT', body: JSON.stringify(body) });
      }
      setForm(EMPTY_AUTHORITY);
      setEditingId(null);
      await onSaved();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  function startEdit(a: Authority) {
    setEditingId(a.id);
    setForm({ name: a.name, shortName: str(a.shortName), websiteUrl: str(a.websiteUrl), description: str(a.description) });
  }

  return (
    <section className="card">
      <h2 className="font-bold text-brand-900">Exam authorities</h2>
      <LocalError error={error} />
      <form onSubmit={(e) => void save(e)} className="mt-3 grid gap-3 sm:grid-cols-2">
        <TextField label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
        <TextField label="Short name" value={form.shortName} onChange={(v) => setForm({ ...form, shortName: v })} placeholder="e.g. SSC" />
        <TextField label="Website URL" value={form.websiteUrl} onChange={(v) => setForm({ ...form, websiteUrl: v })} placeholder="https://…" />
        <TextField label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">{editingId == null ? 'Create authority' : 'Save changes'}</button>
          {editingId != null && (
            <button type="button" className="btn-secondary" onClick={() => { setEditingId(null); setForm(EMPTY_AUTHORITY); }}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <ul className="mt-4 divide-y divide-slate-100 text-sm">
        {items.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <span className="font-semibold text-slate-800">{a.name}</span>
              {a.shortName && <span className="text-slate-500"> ({a.shortName})</span>}
              <span className="block text-xs text-slate-500">#{a.id}{a.websiteUrl ? ` · ${a.websiteUrl}` : ''}</span>
            </span>
            <button type="button" className="btn-secondary" onClick={() => startEdit(a)}>Edit</button>
          </li>
        ))}
        {items.length === 0 && <li className="py-2 text-slate-500">No authorities yet.</li>}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- Examinations

interface ExaminationForm { authorityId: string; name: string; code: string; category: string; description: string }
const EMPTY_EXAMINATION: ExaminationForm = { authorityId: '', name: '', code: '', category: CATEGORIES[0], description: '' };

function ExaminationsEditor({
  items, authorities, onSaved,
}: {
  items: Examination[];
  authorities: Authority[];
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState<ExaminationForm>(EMPTY_EXAMINATION);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body = {
      authorityId: Number(form.authorityId),
      name: form.name,
      code: orNull(form.code),
      category: form.category,
      description: orNull(form.description),
    };
    try {
      if (editingId == null) {
        await adminFetch('/admin/examinations', { method: 'POST', body: JSON.stringify(body) });
      } else {
        await adminFetch(`/admin/examinations/${editingId}`, { method: 'PUT', body: JSON.stringify(body) });
      }
      setForm(EMPTY_EXAMINATION);
      setEditingId(null);
      await onSaved();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  function startEdit(x: Examination) {
    setEditingId(x.id);
    setForm({
      authorityId: String(x.authorityId),
      name: x.name,
      code: str(x.code),
      category: x.category,
      description: str(x.description),
    });
  }

  return (
    <section className="card">
      <h2 className="font-bold text-brand-900">Examinations</h2>
      <LocalError error={error} />
      <form onSubmit={(e) => void save(e)} className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Authority</label>
          <select value={form.authorityId} onChange={(e) => setForm({ ...form, authorityId: e.target.value })} className="input" required>
            <option value="">Select authority…</option>
            {authorities.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <TextField label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required />
        <TextField label="Code" value={form.code} onChange={(v) => setForm({ ...form, code: v })} placeholder="e.g. CGL" />
        <div>
          <label className="label">Category</label>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input" required>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <TextField label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">{editingId == null ? 'Create examination' : 'Save changes'}</button>
          {editingId != null && (
            <button type="button" className="btn-secondary" onClick={() => { setEditingId(null); setForm(EMPTY_EXAMINATION); }}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <ul className="mt-4 divide-y divide-slate-100 text-sm">
        {items.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <span className="font-semibold text-slate-800">{x.name}</span>
              <span className="block text-xs text-slate-500">
                #{x.id} · {x.authorityName} · {x.category}{x.code ? ` · ${x.code}` : ''}
              </span>
            </span>
            <button type="button" className="btn-secondary" onClick={() => startEdit(x)}>Edit</button>
          </li>
        ))}
        {items.length === 0 && <li className="py-2 text-slate-500">No examinations yet.</li>}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- Recruitments

interface RecruitmentForm { examinationId: string; name: string; examYear: string; description: string }
const EMPTY_RECRUITMENT: RecruitmentForm = { examinationId: '', name: '', examYear: '', description: '' };

function RecruitmentsEditor({ examinations }: { examinations: Examination[] }) {
  const [browseExamId, setBrowseExamId] = useState('');
  const [items, setItems] = useState<Recruitment[]>([]);
  const [form, setForm] = useState<RecruitmentForm>(EMPTY_RECRUITMENT);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFor = useCallback(async (examinationId: string) => {
    if (!examinationId) {
      setItems([]);
      return;
    }
    try {
      // No admin list-all exists; recruitments are listed per examination.
      setItems(await adminFetch<Recruitment[]>(`/admin/examinations/${examinationId}/recruitments`));
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);

  useEffect(() => {
    void loadFor(browseExamId);
  }, [browseExamId, loadFor]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body = {
      examinationId: Number(form.examinationId),
      name: form.name,
      examYear: numOrNull(form.examYear),
      description: orNull(form.description),
    };
    try {
      if (editingId == null) {
        await adminFetch('/admin/recruitments', { method: 'POST', body: JSON.stringify(body) });
      } else {
        await adminFetch(`/admin/recruitments/${editingId}`, { method: 'PUT', body: JSON.stringify(body) });
      }
      setForm(EMPTY_RECRUITMENT);
      setEditingId(null);
      setBrowseExamId(String(body.examinationId));
      await loadFor(String(body.examinationId));
    } catch (err) {
      setError(errMsg(err));
    }
  }

  function startEdit(r: Recruitment) {
    setEditingId(r.id);
    setForm({
      examinationId: String(r.examinationId),
      name: r.name,
      examYear: str(r.examYear),
      description: str(r.description),
    });
  }

  return (
    <section className="card">
      <h2 className="font-bold text-brand-900">Recruitments</h2>
      <LocalError error={error} />
      <form onSubmit={(e) => void save(e)} className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Examination</label>
          <select value={form.examinationId} onChange={(e) => setForm({ ...form, examinationId: e.target.value })} className="input" required>
            <option value="">Select examination…</option>
            {examinations.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </div>
        <TextField label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required placeholder="e.g. 2026 Recruitment" />
        <TextField label="Exam year" value={form.examYear} onChange={(v) => setForm({ ...form, examYear: v })} numeric />
        <TextField label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">{editingId == null ? 'Create recruitment' : 'Save changes'}</button>
          {editingId != null && (
            <button type="button" className="btn-secondary" onClick={() => { setEditingId(null); setForm(EMPTY_RECRUITMENT); }}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <div className="mt-4">
        <label className="label">Browse recruitments of</label>
        <select value={browseExamId} onChange={(e) => setBrowseExamId(e.target.value)} className="input max-w-md">
          <option value="">Select examination…</option>
          {examinations.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
        </select>
      </div>
      <ul className="mt-2 divide-y divide-slate-100 text-sm">
        {items.map((r) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <span className="font-semibold text-slate-800">{r.name}</span>
              <span className="block text-xs text-slate-500">#{r.id}{r.examYear ? ` · ${r.examYear}` : ''}</span>
            </span>
            <button type="button" className="btn-secondary" onClick={() => startEdit(r)}>Edit</button>
          </li>
        ))}
        {browseExamId && items.length === 0 && <li className="py-2 text-slate-500">No recruitments for this examination yet.</li>}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- Document types

interface DocTypeForm { code: string; name: string; description: string }
const EMPTY_DOCTYPE: DocTypeForm = { code: '', name: '', description: '' };

function DocumentTypesEditor({ items, onSaved }: { items: DocumentTypeInfo[]; onSaved: () => Promise<void> }) {
  const [form, setForm] = useState<DocTypeForm>(EMPTY_DOCTYPE);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body = { code: form.code, name: form.name, description: orNull(form.description) };
    try {
      if (editingId == null) {
        await adminFetch('/admin/document-types', { method: 'POST', body: JSON.stringify(body) });
      } else {
        await adminFetch(`/admin/document-types/${editingId}`, { method: 'PUT', body: JSON.stringify(body) });
      }
      setForm(EMPTY_DOCTYPE);
      setEditingId(null);
      await onSaved();
    } catch (err) {
      setError(errMsg(err));
    }
  }

  function startEdit(t: DocumentTypeInfo) {
    setEditingId(t.id);
    setForm({ code: t.code, name: t.name, description: str(t.description) });
  }

  return (
    <section className="card">
      <h2 className="font-bold text-brand-900">Document types</h2>
      <LocalError error={error} />
      <form onSubmit={(e) => void save(e)} className="mt-3 grid gap-3 sm:grid-cols-3">
        <TextField label="Code" value={form.code} onChange={(v) => setForm({ ...form, code: v })} required placeholder="e.g. PHOTOGRAPH" />
        <TextField label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} required placeholder="e.g. Photograph" />
        <TextField label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">{editingId == null ? 'Create type' : 'Save changes'}</button>
          {editingId != null && (
            <button type="button" className="btn-secondary" onClick={() => { setEditingId(null); setForm(EMPTY_DOCTYPE); }}>
              Cancel edit
            </button>
          )}
        </div>
      </form>
      <ul className="mt-4 divide-y divide-slate-100 text-sm">
        {items.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <span className="font-semibold text-slate-800">{t.name}</span>
              <span className="block text-xs text-slate-500">#{t.id} · {t.code}</span>
            </span>
            <button type="button" className="btn-secondary" onClick={() => startEdit(t)}>Edit</button>
          </li>
        ))}
        {items.length === 0 && <li className="py-2 text-slate-500">No document types yet.</li>}
      </ul>
    </section>
  );
}

// ------------------------------------------------------- Requirements + sources

const SOURCE_TYPES = ['NOTIFICATION_PDF', 'OFFICIAL_PAGE', 'GAZETTE', 'OTHER'] as const;

interface RequirementForm {
  documentTypeId: string;
  mandatory: boolean;
  acceptedInputFormats: string;
  outputFormat: string;
  minSizeBytes: string;
  maxSizeBytes: string;
  widthPx: string;
  heightPx: string;
  minWidthPx: string;
  maxWidthPx: string;
  minHeightPx: string;
  maxHeightPx: string;
  aspectRatio: string;
  backgroundRule: string;
  additionalInstructions: string;
  sourceReference: string;
  needsReview: boolean;
  displayOrder: string;
}

const EMPTY_REQUIREMENT: RequirementForm = {
  documentTypeId: '', mandatory: true, acceptedInputFormats: '', outputFormat: '',
  minSizeBytes: '', maxSizeBytes: '', widthPx: '', heightPx: '', minWidthPx: '', maxWidthPx: '',
  minHeightPx: '', maxHeightPx: '', aspectRatio: '', backgroundRule: '', additionalInstructions: '',
  sourceReference: '', needsReview: false, displayOrder: '0',
};

function formatsToDto(text: string): string | null {
  const parts = text.split(',').map((p) => p.trim().toUpperCase()).filter(Boolean);
  return parts.length ? JSON.stringify(parts) : null;
}

function formatsFromDto(raw: string | null): string {
  if (!raw) return '';
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.map(String).join(', ');
  } catch {
    /* fall through: show the stored text as-is */
  }
  return raw;
}

function requirementToForm(r: RequirementDto): RequirementForm {
  return {
    documentTypeId: String(r.documentTypeId),
    mandatory: r.mandatory,
    acceptedInputFormats: formatsFromDto(r.acceptedInputFormats),
    outputFormat: str(r.outputFormat),
    minSizeBytes: str(r.minSizeBytes),
    maxSizeBytes: str(r.maxSizeBytes),
    widthPx: str(r.widthPx),
    heightPx: str(r.heightPx),
    minWidthPx: str(r.minWidthPx),
    maxWidthPx: str(r.maxWidthPx),
    minHeightPx: str(r.minHeightPx),
    maxHeightPx: str(r.maxHeightPx),
    aspectRatio: str(r.aspectRatio),
    backgroundRule: str(r.backgroundRule),
    additionalInstructions: str(r.additionalInstructions),
    sourceReference: str(r.sourceReference),
    needsReview: r.needsReview,
    displayOrder: String(r.displayOrder ?? 0),
  };
}

interface SourceForm { sourceType: string; url: string; documentReference: string; pageReference: string; notes: string }
const EMPTY_SOURCE: SourceForm = { sourceType: 'NOTIFICATION_PDF', url: '', documentReference: '', pageReference: '', notes: '' };

function RequirementsAndSourcesEditor({
  notifications, docTypes, onContentSaved,
}: {
  notifications: ExamNotification[];
  docTypes: DocumentTypeInfo[];
  onContentSaved?: () => Promise<void>;
}) {
  const [notificationId, setNotificationId] = useState('');
  const selectedNotice = useRef('');
  const [requirements, setRequirements] = useState<RequirementDto[]>([]);
  const [sources, setSources] = useState<OfficialSource[]>([]);
  const [reqForm, setReqForm] = useState<RequirementForm>(EMPTY_REQUIREMENT);
  const [editingReqId, setEditingReqId] = useState<number | null>(null);
  const [sourceForm, setSourceForm] = useState<SourceForm>(EMPTY_SOURCE);
  const [editingSourceId, setEditingSourceId] = useState<number | null>(null);
  const selectedStatus = notifications.find((n) => String(n.id) === notificationId)?.status;
  const editable = selectedStatus === 'DRAFT' || selectedStatus === 'VERIFIED';
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (id: string) => {
    if (!id) {
      setRequirements([]);
      setSources([]);
      return;
    }
    try {
      const [reqs, srcs] = await Promise.all([
        adminFetch<RequirementDto[]>(`/admin/notifications/${id}/requirements`),
        adminFetch<OfficialSource[]>(`/admin/notifications/${id}/sources`),
      ]);
      if (selectedNotice.current !== id) return;
      setRequirements(reqs);
      setSources(srcs);
    } catch (err) {
      if (selectedNotice.current === id) setError(errMsg(err));
    }
  }, []);

  useEffect(() => {
    void load(notificationId);
  }, [notificationId, load]);

  async function saveRequirement(e: React.FormEvent) {
    e.preventDefault();
    if (!notificationId || !editable) return;
    setError(null);
    const body = {
      documentTypeId: Number(reqForm.documentTypeId),
      mandatory: reqForm.mandatory,
      acceptedInputFormats: formatsToDto(reqForm.acceptedInputFormats),
      outputFormat: orNull(reqForm.outputFormat),
      minSizeBytes: numOrNull(reqForm.minSizeBytes),
      maxSizeBytes: numOrNull(reqForm.maxSizeBytes),
      widthPx: numOrNull(reqForm.widthPx),
      heightPx: numOrNull(reqForm.heightPx),
      minWidthPx: numOrNull(reqForm.minWidthPx),
      maxWidthPx: numOrNull(reqForm.maxWidthPx),
      minHeightPx: numOrNull(reqForm.minHeightPx),
      maxHeightPx: numOrNull(reqForm.maxHeightPx),
      aspectRatio: orNull(reqForm.aspectRatio),
      backgroundRule: orNull(reqForm.backgroundRule),
      additionalInstructions: orNull(reqForm.additionalInstructions),
      sourceReference: orNull(reqForm.sourceReference),
      needsReview: reqForm.needsReview,
      displayOrder: reqForm.displayOrder.trim() ? Number(reqForm.displayOrder) : 0,
    };
    try {
      if (editingReqId == null) {
        await adminFetch(`/admin/notifications/${notificationId}/requirements`, {
          method: 'POST',
          body: JSON.stringify(body),
        });
      } else {
        await adminFetch(`/admin/requirements/${editingReqId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
      }
      setReqForm(EMPTY_REQUIREMENT);
      setEditingReqId(null);
      await Promise.all([load(notificationId), onContentSaved?.()]);
    } catch (err) {
      setError(errMsg(err));
    }
  }

  async function saveSource(e: React.FormEvent) {
    e.preventDefault();
    if (!notificationId || !editable) return;
    setError(null);
    try {
      const basePath = `/admin/notifications/${notificationId}/sources`;
      await adminFetch(editingSourceId == null ? basePath : `${basePath}/${editingSourceId}`, {
        method: editingSourceId == null ? 'POST' : 'PUT',
        body: JSON.stringify({
          sourceType: sourceForm.sourceType,
          url: orNull(sourceForm.url),
          documentReference: orNull(sourceForm.documentReference),
          pageReference: orNull(sourceForm.pageReference),
          notes: orNull(sourceForm.notes),
        }),
      });
      setSourceForm(EMPTY_SOURCE);
      setEditingSourceId(null);
      await Promise.all([load(notificationId), onContentSaved?.()]);
    } catch (err) {
      setError(errMsg(err));
    }
  }

  return (
    <section className="card">
      <h2 className="font-bold text-brand-900">Document requirements &amp; official sources</h2>
      <p className="mt-1 text-sm text-slate-600">
        Pick a notification to edit the document requirements that define its specification, and to
        attach the official sources those requirements were read from. Copy values exactly from the
        official notification — leave a field empty when the notification does not state it, and use
        the needs-review flag when the wording is ambiguous.
      </p>
      <LocalError error={error} />
      <div className="mt-3 max-w-md">
        <label className="label">Notification</label>
        <select value={notificationId} onChange={(e) => {
          selectedNotice.current = e.target.value;
          setNotificationId(e.target.value);
          setEditingReqId(null);
          setEditingSourceId(null);
          setReqForm(EMPTY_REQUIREMENT);
          setSourceForm(EMPTY_SOURCE);
          setRequirements([]);
          setSources([]);
          setError(null);
        }} className="input">
          <option value="">Select notification…</option>
          {notifications.map((n) => (
            <option key={n.id} value={n.id}>
              {n.title} ({n.identifier}, v{n.version}, {n.status})
            </option>
          ))}
        </select>
      </div>

      {notificationId && (
        <>
          {selectedStatus === 'VERIFIED' && (
            <p className="mt-3 text-sm text-secondary">Changing a requirement or citation returns this notice to DRAFT for fresh verification.</p>
          )}
          {!editable && (
            <p className="mt-3 text-sm text-secondary">This version is read-only. Create a new version to make changes.</p>
          )}
          {editable && <>
          <h3 className="mt-5 font-semibold text-brand-900">
            {editingReqId == null ? 'Add a requirement' : `Edit requirement #${editingReqId}`}
          </h3>
          <form onSubmit={(e) => void saveRequirement(e)} className="mt-2 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label">Document type</label>
              <select
                value={reqForm.documentTypeId}
                onChange={(e) => setReqForm({ ...reqForm, documentTypeId: e.target.value })}
                className="input"
                required
              >
                <option value="">Select type…</option>
                {docTypes.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.code})</option>)}
              </select>
            </div>
            <TextField
              label="Accepted input formats"
              value={reqForm.acceptedInputFormats}
              onChange={(v) => setReqForm({ ...reqForm, acceptedInputFormats: v })}
              placeholder="JPEG, PNG"
              hint="Comma-separated; stored as the JSON array the public API returns."
            />
            <div>
              <label className="label">Output format</label>
              <select value={reqForm.outputFormat} onChange={(e) => setReqForm({ ...reqForm, outputFormat: e.target.value })} className="input">
                <option value="">Not specified</option>
                <option value="JPEG">JPEG</option>
                <option value="PNG">PNG</option>
                <option value="PDF">PDF</option>
              </select>
            </div>
            <TextField label="Minimum size (bytes)" value={reqForm.minSizeBytes} onChange={(v) => setReqForm({ ...reqForm, minSizeBytes: v })} numeric hint={reqForm.minSizeBytes ? `= ${formatBytes(numOrNull(reqForm.minSizeBytes))}` : 'Exact bytes, e.g. 10000 for 10 KB (1 KB = 1,000 bytes).'} />
            <TextField label="Maximum size (bytes)" value={reqForm.maxSizeBytes} onChange={(v) => setReqForm({ ...reqForm, maxSizeBytes: v })} numeric hint={reqForm.maxSizeBytes ? `= ${formatBytes(numOrNull(reqForm.maxSizeBytes))}` : 'Exact bytes, e.g. 50000 for 50 KB (1 KB = 1,000 bytes).'} />
            <TextField label="Display order" value={reqForm.displayOrder} onChange={(v) => setReqForm({ ...reqForm, displayOrder: v })} numeric />
            <TextField label="Exact width (px)" value={reqForm.widthPx} onChange={(v) => setReqForm({ ...reqForm, widthPx: v })} numeric />
            <TextField label="Exact height (px)" value={reqForm.heightPx} onChange={(v) => setReqForm({ ...reqForm, heightPx: v })} numeric />
            <TextField label="Aspect ratio" value={reqForm.aspectRatio} onChange={(v) => setReqForm({ ...reqForm, aspectRatio: v })} placeholder="e.g. 7:9" />
            <TextField label="Minimum width (px)" value={reqForm.minWidthPx} onChange={(v) => setReqForm({ ...reqForm, minWidthPx: v })} numeric />
            <TextField label="Maximum width (px)" value={reqForm.maxWidthPx} onChange={(v) => setReqForm({ ...reqForm, maxWidthPx: v })} numeric />
            <TextField label="Background rule" value={reqForm.backgroundRule} onChange={(v) => setReqForm({ ...reqForm, backgroundRule: v })} placeholder="e.g. White background" />
            <TextField label="Minimum height (px)" value={reqForm.minHeightPx} onChange={(v) => setReqForm({ ...reqForm, minHeightPx: v })} numeric />
            <TextField label="Maximum height (px)" value={reqForm.maxHeightPx} onChange={(v) => setReqForm({ ...reqForm, maxHeightPx: v })} numeric />
            <TextField label="Source reference" value={reqForm.sourceReference} onChange={(v) => setReqForm({ ...reqForm, sourceReference: v })} placeholder="e.g. Notification PDF, page 12" />
            <div className="sm:col-span-3">
              <TextField label="Additional instructions" value={reqForm.additionalInstructions} onChange={(v) => setReqForm({ ...reqForm, additionalInstructions: v })} placeholder="Official wording, copied — not paraphrased" />
            </div>
            <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
              <CheckField label="Mandatory document" value={reqForm.mandatory} onChange={(v) => setReqForm({ ...reqForm, mandatory: v })} />
              <CheckField
                label="Needs review"
                value={reqForm.needsReview}
                onChange={(v) => setReqForm({ ...reqForm, needsReview: v })}
                hint="The official wording is ambiguous; applicants will be told to re-check it."
              />
            </div>
            <div className="flex gap-2 sm:col-span-3">
              <button type="submit" className="btn-primary">{editingReqId == null ? 'Add requirement' : 'Save changes'}</button>
              {editingReqId != null && (
                <button type="button" className="btn-secondary" onClick={() => { setEditingReqId(null); setReqForm(EMPTY_REQUIREMENT); }}>
                  Cancel edit
                </button>
              )}
            </div>
          </form>

          </>}
          <ul className="mt-4 divide-y divide-slate-100 text-sm">
            {requirements.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>
                  <span className="font-semibold text-slate-800">{r.documentTypeName}</span>
                  <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                    {r.mandatory ? 'Mandatory' : 'Optional'}
                  </span>
                  {r.needsReview && (
                    <span className="ml-1 rounded-full bg-warning-subtle px-2 py-0.5 text-[11px] font-bold text-warning-text">Needs review</span>
                  )}
                  <span className="block text-xs text-slate-500">
                    {r.outputFormat ? `Output ${r.outputFormat}` : 'No output format'}
                    {r.widthPx && r.heightPx ? ` · ${r.widthPx} × ${r.heightPx} px` : ''}
                    {r.minSizeBytes != null || r.maxSizeBytes != null
                      ? ` · ${formatBytes(r.minSizeBytes)} – ${formatBytes(r.maxSizeBytes)}`
                      : ''}
                    {r.aspectRatio ? ` · ${r.aspectRatio}` : ''}
                  </span>
                </span>
                {editable && <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => { setEditingReqId(r.id); setReqForm(requirementToForm(r)); }}
                >
                  Edit
                </button>}
              </li>
            ))}
            {requirements.length === 0 && <li className="py-2 text-slate-500">No requirements yet for this notification.</li>}
          </ul>

          {editable && <>
          <h3 className="mt-6 font-semibold text-brand-900">{editingSourceId == null ? 'Attach an official source' : 'Edit official citation'}</h3>
          <form onSubmit={(e) => void saveSource(e)} className="mt-2 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Source type</label>
              <select value={sourceForm.sourceType} onChange={(e) => setSourceForm({ ...sourceForm, sourceType: e.target.value })} className="input" required>
                {SOURCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <TextField label="URL" value={sourceForm.url} onChange={(v) => setSourceForm({ ...sourceForm, url: v })} placeholder="https://…" />
            <TextField label="Document reference" value={sourceForm.documentReference} onChange={(v) => setSourceForm({ ...sourceForm, documentReference: v })} placeholder="e.g. Advertisement number / PDF file name" />
            <TextField label="Page reference" value={sourceForm.pageReference} onChange={(v) => setSourceForm({ ...sourceForm, pageReference: v })} placeholder="e.g. Page 12, photo specification table" />
            <div className="sm:col-span-2">
              <TextField label="Notes" value={sourceForm.notes} onChange={(v) => setSourceForm({ ...sourceForm, notes: v })} />
            </div>
            <div>
              <button type="submit" className="btn-primary">{editingSourceId == null ? 'Attach source' : 'Save citation'}</button>
              {editingSourceId != null && (
                <button type="button" className="btn-secondary ml-2" onClick={() => {
                  setEditingSourceId(null);
                  setSourceForm(EMPTY_SOURCE);
                }}>Cancel</button>
              )}
            </div>
          </form>
          </>}
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {sources.map((s) => (
              <li key={s.id} className="py-2">
                <span className="font-semibold text-slate-800">{s.sourceType}</span>
                <span className="block text-xs text-slate-500">
                  {[s.documentReference, s.pageReference, s.url].filter(Boolean).join(' · ') || 'No reference recorded'}
                </span>
                {s.notes && <span className="block text-xs text-slate-500">{s.notes}</span>}
                {editable && <button type="button" className="btn-secondary mt-2" onClick={() => {
                  setEditingSourceId(s.id);
                  setSourceForm({ sourceType: s.sourceType, url: s.url ?? '', documentReference: s.documentReference ?? '',
                    pageReference: s.pageReference ?? '', notes: s.notes ?? '' });
                }}>Edit citation</button>}
              </li>
            ))}
            {sources.length === 0 && <li className="py-2 text-slate-500">No official sources attached yet. A notification cannot be verified without one.</li>}
          </ul>
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Container

export type AdminEditorSection =
  | 'authorities'
  | 'examinations'
  | 'recruitments'
  | 'document-types'
  | 'requirements';

export function AdminEditors({
  notifications,
  section,
  onContentSaved,
}: {
  notifications: ExamNotification[];
  /** When set, render only that editor (admin sidebar sections). */
  section?: AdminEditorSection;
  onContentSaved?: () => Promise<void>;
}) {
  const [authorities, setAuthorities] = useState<Authority[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [docTypes, setDocTypes] = useState<DocumentTypeInfo[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadShared = useCallback(async () => {
    try {
      const [auths, exams, types] = await Promise.all([
        adminFetch<Authority[]>('/admin/authorities'),
        adminFetch<Examination[]>('/admin/examinations'),
        adminFetch<DocumentTypeInfo[]>('/public/document-types'),
      ]);
      setAuthorities(auths);
      setExaminations(exams);
      setDocTypes(types);
      setError(null);
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);

  useEffect(() => {
    void loadShared();
  }, [loadShared]);

  return (
    <div className="space-y-6">
      <LocalError error={error} />
      {(!section || section === 'authorities') && (
        <AuthoritiesEditor items={authorities} onSaved={loadShared} />
      )}
      {(!section || section === 'examinations') && (
        <ExaminationsEditor items={examinations} authorities={authorities} onSaved={loadShared} />
      )}
      {(!section || section === 'recruitments') && (
        <RecruitmentsEditor examinations={examinations} />
      )}
      {(!section || section === 'document-types') && (
        <DocumentTypesEditor items={docTypes} onSaved={loadShared} />
      )}
      {(!section || section === 'requirements') && (
        <RequirementsAndSourcesEditor notifications={notifications} docTypes={docTypes} onContentSaved={onContentSaved} />
      )}
    </div>
  );
}
