import { useEffect, useRef, useState } from 'react';
import { downloadBlob, safeFileName } from '../processing/image';
import { convertWebp, WebpError, webpLimits, type WebpOutput } from '../processing/webp';
import { formatBytes } from '../types';

export default function WebpConverter() {
  const [file, setFile] = useState<File>();
  const [format, setFormat] = useState<WebpOutput>('JPEG');
  const [result, setResult] = useState<Awaited<ReturnType<typeof convertWebp>>>();
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function clear(message = '') {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setResult(undefined);
    setError('');
    setStatus(message);
  }

  async function convert() {
    if (!file || pending.current) return;
    clear('Converting on this device…');
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    try {
      const copy = await convertWebp(file, format, controller.signal);
      if (controller.signal.aborted) return;
      setResult(copy);
      setStatus(`${copy.width} × ${copy.height} px · ${formatBytes(copy.blob.size)}. Check your exam’s file limits.`);
    } catch (err) {
      if (controller.signal.aborted) return;
      setStatus('');
      setError(err instanceof WebpError ? err.message : 'Could not convert this WebP. Try a smaller still image or another browser.');
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <section className="card space-y-3" aria-labelledby="webp-heading">
      <h2 id="webp-heading" className="type-h3">WebP to JPG or PNG</h2>
      <p className="text-sm text-secondary" id="webp-limits">{webpLimits}</p>
      <div className="flex flex-wrap items-center gap-2">
        <input type="file" accept="image/webp,.webp" id="webp-file" className="file-picker-input sr-only"
          aria-describedby="webp-limits" onChange={e => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            if (picked) { clear(); setFile(picked); }
          }} />
        <label htmlFor="webp-file" className="file-picker-label btn-secondary cursor-pointer">
          {file ? 'Change WebP' : 'Choose WebP'}
        </label>
        <select className="input w-auto" aria-label="Output format" value={format}
          onChange={e => { clear(); setFormat(e.target.value as WebpOutput); }}>
          <option>JPEG</option>
          <option>PNG</option>
        </select>
        {busy ? (
          <button type="button" className="btn-secondary" onClick={() => clear('Cancelled.')}>Cancel</button>
        ) : result && file ? (
          <button type="button" className="btn-primary" onClick={() => downloadBlob(result.blob,
            safeFileName(file.name.replace(/\.webp$/i, '')) + (format === 'JPEG' ? '.jpg' : '.png'))}>
            Download {format === 'JPEG' ? 'JPG' : 'PNG'}
          </button>
        ) : <button type="button" className="btn-primary" disabled={!file} onClick={convert}>Convert</button>}
      </div>
      {file && <p className="break-words text-sm">Selected: {file.name}</p>}
      <p className="text-sm text-secondary">Keeps image dimensions. JPEG replaces transparency with white. PNG keeps transparency.</p>
      <p role="status" className={status ? 'text-sm' : 'sr-only'}>{status}</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}
