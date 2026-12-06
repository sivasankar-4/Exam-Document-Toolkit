import { useEffect, useState, type FormEvent } from 'react';
import { adminFetch } from '../api/client';
import { Spinner } from '../components/ui';
import type { Authority } from '../types';
import {
  DEFAULT_INTERVAL_MINUTES,
  isSourceSettingsAccessDenied,
  MAX_INTERVAL_MINUTES,
  MIN_INTERVAL_MINUTES,
  saveSourceSettings,
  setSourceActivation,
  SOURCE_TYPES,
  type SourceSetting,
  type SourceType,
} from './sourceSettingsApi';

type SourceForm = {
  authorityId: string;
  name: string;
  url: string;
  sourceType: SourceType;
  intervalMinutes: string;
};

const EMPTY_FORM: SourceForm = {
  authorityId: '',
  name: '',
  url: '',
  sourceType: 'HTML',
  intervalMinutes: String(DEFAULT_INTERVAL_MINUTES),
};

type Props = {
  settings: SourceSetting[];
  onSaved: (setting: SourceSetting) => void;
  onAccessDenied: () => void;
};

export default function SourceSettings({ settings, onSaved, onAccessDenied }: Props) {
  const [authorities, setAuthorities] = useState<Authority[] | null>(null);
  const [authorityError, setAuthorityError] = useState(false);
  const [authorityRequest, setAuthorityRequest] = useState(0);
  const [form, setForm] = useState<SourceForm>(EMPTY_FORM);
  const [editing, setEditing] = useState<number | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void adminFetch<Authority[]>('/admin/authorities', { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setAuthorities(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setAuthorityError(true);
      });
    return () => controller.abort();
  }, [authorityRequest]);

  function edit(setting: SourceSetting) {
    setEditing(setting.id);
    setError(null);
    setFeedback(null);
    setForm({
      authorityId: String(setting.authorityId),
      name: setting.name,
      url: setting.url,
      sourceType: setting.sourceType,
      intervalMinutes: String(setting.intervalMinutes),
    });
  }

  function fail(err: unknown) {
    if (isSourceSettingsAccessDenied(err)) {
      onAccessDenied();
    } else {
      setError(err instanceof Error ? err.message : 'Source settings could not be saved.');
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !authorities?.some((authority) => String(authority.id) === form.authorityId)) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const setting = await saveSourceSettings({
        authorityId: Number(form.authorityId),
        name: form.name,
        url: form.url,
        sourceType: form.sourceType,
        intervalMinutes: Number(form.intervalMinutes),
      }, editing);
      onSaved(setting);
      setFeedback(editing === undefined ? 'Source created. Monitoring preference is disabled.' : 'Source settings updated.');
      setEditing(undefined);
      setForm(EMPTY_FORM);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  async function toggle(setting: SourceSetting) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setFeedback(null);
    try {
      const saved = await setSourceActivation(setting.id, !setting.monitoringEnabled);
      onSaved(saved);
      setFeedback(saved.monitoringEnabled
        ? 'Enabled preference saved. No monitoring will run.'
        : 'Monitoring preference disabled.');
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="source-settings-title">
      <div className="card space-y-2">
        <h2 id="source-settings-title" className="type-h3">Source Settings</h2>
        <p className="text-sm text-secondary">
          Configure official sources for future monitoring. New sources start disabled. Enabling a
          source only saves a preference; this release does not fetch or monitor any source.
        </p>
      </div>
      <div className="card space-y-3">
        <h3 className="type-h3">{editing === undefined ? 'Add official source' : 'Edit official source'}</h3>
        {authorityError ? (
          <div className="space-y-2">
            <p className="text-sm text-danger" role="alert">The examination authorities could not be loaded.</p>
            <button type="button" className="btn-secondary" onClick={() => {
              setAuthorityError(false);
              setAuthorityRequest((request) => request + 1);
            }}>Retry authorities</button>
          </div>
        ) : authorities === null ? (
          <Spinner label="Loading examination authorities." />
        ) : authorities.length === 0 ? (
          <p className="text-sm text-secondary">Add an examination authority before configuring a source.</p>
        ) : (
          <form className="space-y-3" onSubmit={(event) => void submit(event)}>
            <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="source-setting-authority">Examination authority</label>
                <select className="input" id="source-setting-authority" required value={form.authorityId}
                  onChange={(event) => setForm({ ...form, authorityId: event.target.value })}>
                  <option value="">Select an authority</option>
                  {authorities.map((authority) => <option key={authority.id} value={authority.id}>{authority.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="source-setting-name">Source name</label>
                <input className="input" id="source-setting-name" required maxLength={200} value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="source-setting-url">Official source URL</label>
                <input className="input" id="source-setting-url" type="url" maxLength={500} required value={form.url}
                  aria-describedby="source-setting-url-help"
                  onChange={(event) => setForm({ ...form, url: event.target.value })} />
                <p id="source-setting-url-help" className="mt-1 text-sm text-secondary">
                  Use HTTPS on the authority’s domain, without credentials, a query string, or a fragment.
                </p>
              </div>
              <div>
                <label className="label" htmlFor="source-setting-type">Source type</label>
                <select className="input" id="source-setting-type" value={form.sourceType}
                  onChange={(event) => setForm({ ...form, sourceType: event.target.value as SourceType })}>
                  {SOURCE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="source-setting-interval">Check interval (minutes)</label>
                <input className="input" id="source-setting-interval" type="number" required step={1}
                  min={MIN_INTERVAL_MINUTES} max={MAX_INTERVAL_MINUTES} value={form.intervalMinutes}
                  onChange={(event) => setForm({ ...form, intervalMinutes: event.target.value })} />
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy || !form.name.trim() || !form.authorityId}>
                {editing === undefined ? 'Save source' : 'Save changes'}
              </button>
              {editing !== undefined && <button type="button" className="btn-secondary" disabled={busy} onClick={() => {
                setEditing(undefined);
                setForm(EMPTY_FORM);
                setError(null);
              }}>Cancel edit</button>}
            </div>
          </form>
        )}
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        {feedback && <p className="text-sm text-secondary" role="status">{feedback}</p>}
      </div>
      <div className="space-y-2">
        <h3 className="type-h3">Configured sources</h3>
        {settings.length === 0 && <p className="card text-sm text-secondary">No official sources configured yet.</p>}
        {settings.map((setting) => (
          <article key={setting.id} className="card space-y-2">
            <h4 className="font-semibold text-navy">{setting.name}</h4>
            <p className="text-sm text-secondary">
              {authorities?.find((authority) => authority.id === setting.authorityId)?.name ?? `Authority #${setting.authorityId}`}
              {' · '}{setting.sourceType}{' · '}{setting.intervalMinutes} minutes
            </p>
            <p className="break-all text-sm">{setting.url}</p>
            <p className="text-sm">Monitoring preference: <strong>{setting.monitoringEnabled ? 'Enabled' : 'Disabled'}</strong></p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" disabled={busy || authorities === null}
                aria-label={`Edit ${setting.name}`} onClick={() => edit(setting)}>Edit</button>
              <button type="button" className="btn-secondary" disabled={busy}
                aria-label={`${setting.monitoringEnabled ? 'Disable' : 'Enable'} ${setting.name}`}
                onClick={() => void toggle(setting)}>
                {setting.monitoringEnabled ? 'Disable' : 'Enable'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
