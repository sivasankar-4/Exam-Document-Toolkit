import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { A4, pageLayout, previewSources, type ImagePage, type Turns } from '../processing/imagePage';
import { formatBytes } from '../types';

export const imageAccept = 'image/jpeg,image/png,image/heic,image/heif,.heic,.heif';

function Sheet({ page, thumbnail = false }: { page: ImagePage; thumbnail?: boolean }) {
  const source = previewSources.get(page.file);
  const [image, setImage] = useState<{ source: typeof source; url: string }>();
  const [failed, setFailed] = useState('');
  useEffect(() => {
    if (!source) return;
    const next = URL.createObjectURL(thumbnail && source.thumbnail ? source.thumbnail : source.source);
    setImage({ source, url: next });
    return () => URL.revokeObjectURL(next);
  }, [source, thumbnail]);

  const url = image?.source === source && image?.url;
  if (!source || (url && failed === url)) return <span className="text-xs">Preview unavailable</span>;
  const { w, h } = pageLayout(source.width, source.height, source.orientation, page.turns);
  // Browsers display JPEGs upright before applying CSS transforms. PDF PNGs use raw pixels.
  const swapped = source.orientation >= 5;
  return (
    <span className="relative block w-full overflow-hidden bg-white shadow-sm ring-1 ring-slate-300"
      style={{ aspectRatio: A4.join(' / ') }} data-sheet="">
      {url && <img key={url} alt="" src={url} loading="lazy" onError={() => setFailed(url)}
        className="absolute left-1/2 top-1/2 max-w-none"
        style={{
          width: (swapped ? h : w) / A4[0] * 100 + '%',
          height: (swapped ? w : h) / A4[1] * 100 + '%',
          imageOrientation: source.png ? 'none' : 'from-image',
          transform: `translate(-50%, -50%) rotate(${page.turns * 90}deg)`,
        }} />}
    </span>
  );
}

type Props = {
  pages: ImagePage[];
  checking: boolean;
  onChange: (next: ImagePage[]) => void;
  onReplace: (id: number, file: File) => void;
};

export default function ImagePages({ pages, checking, onChange, onReplace }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const previous = useRef(pages);
  useEffect(() => {
    const replaced = pages.findIndex((page, index) =>
      previous.current[index]?.id === page.id && previous.current[index].file !== page.file);
    if (replaced !== -1) {
      setMessage(`Page ${replaced + 1} replaced with ${pages[replaced].file.name}. Rotation reset.`);
    }
    previous.current = pages;
  }, [pages]);
  const active = preview === null ? undefined : pages[preview];
  useLayoutEffect(() => {
    // Open after the Close button is mounted so native dialog focus works.
    if (active && !dialog.current?.open) dialog.current?.showModal();
  }, [active]);
  const focusAfterEdit = useRef<string>();
  useLayoutEffect(() => {
    if (focusAfterEdit.current) {
      document.getElementById(focusAfterEdit.current)?.focus();
      focusAfterEdit.current = undefined;
    }
  }, [pages]);

  function move(index: number, delta: number) {
    const target = index + delta;
    if (!pages[target]) return;
    const next = [...pages];
    [next[index], next[target]] = [next[target], next[index]];
    focusAfterEdit.current = `image-${delta < 0 ? 'up' : 'down'}-${pages[index].id}`;
    onChange(next);
    setMessage(`Moved ${pages[index].file.name} to page ${target + 1} of ${pages.length}.`);
  }

  return <>
    <p role="status" aria-atomic="true" className="sr-only">{message}</p>
    <ol className="mb-4 space-y-3" aria-label="PDF pages">
      {pages.map((page, index) => {
        const { file, id, turns } = page;
        const number = index + 1;
        const label = `page ${number}, ${file.name}`;
        return <li key={id} className="grid gap-3 rounded-lg border border-line bg-subtle p-3 sm:grid-cols-[auto_1fr] sm:items-center">
          <div className="flex min-w-0 items-center gap-4 sm:contents">
            <button type="button" className="w-20 shrink-0 rounded text-sm font-semibold text-primary sm:row-span-2"
              aria-label={`Preview ${label}, ${turns * 90} degrees`} aria-haspopup="dialog"
              onClick={() => setPreview(index)}>
              <Sheet key={id} page={page} thumbnail />
              <span className="mt-2 block">Preview</span>
            </button>
            <div className="min-w-0 sm:col-start-2 sm:row-start-1 sm:self-start">
              <strong id={'page-number-' + id}>Page {number}</strong>
              <p className="break-words text-sm [overflow-wrap:anywhere]">{file.name}</p>
              <p className="text-xs text-slate-600">{formatBytes(file.size)} · {turns * 90}°</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-start-2">
            {([-1, 1] as const).map(delta => {
              const up = delta === -1;
              const blocked = !pages[index + delta];
              return <button key={delta} type="button" id={`image-${up ? 'up' : 'down'}-${id}`}
                aria-disabled={blocked} aria-label={`Move ${label} ${up ? 'up' : 'down'}`}
                className="btn-secondary px-3 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                onClick={() => move(index, delta)}>{up ? 'Move up' : 'Move down'}</button>;
            })}
            <button type="button" className="btn-secondary px-3" aria-label={`Rotate ${label} clockwise 90 degrees`}
              onClick={() => {
                const next = ((turns + 1) % 4) as Turns;
                onChange(pages.map(item => item === page ? { ...page, turns: next } : item));
                setMessage(`Page ${number} rotated to ${next * 90} degrees.`);
              }}>Rotate 90°</button>
            <input id={'replace-' + id} type="file" accept={imageAccept} disabled={checking}
              className="file-picker-input sr-only" aria-label={`Replace ${label}`}
              onChange={e => {
                const replacement = e.target.files?.[0];
                e.target.value = '';
                if (replacement) onReplace(id, replacement);
              }} />
            <label className="file-picker-label btn-secondary cursor-pointer px-3" htmlFor={'replace-' + id}>Replace</label>
            <button type="button" aria-label={`Remove ${file.name}`} aria-describedby={'page-number-' + id}
              className="btn-ghost text-danger" onClick={() => {
                const neighbor = pages[index + 1] ?? pages[index - 1];
                focusAfterEdit.current = neighbor ? 'image-up-' + neighbor.id : 'pdf-images-files';
                onChange(pages.filter(item => item !== page));
                setMessage(`Removed page ${number}. ${pages.length - 1} remaining.`);
              }}>Remove</button>
          </div>
        </li>;
      })}
    </ol>
    <dialog ref={dialog} aria-label="A4 page preview" onClose={() => setPreview(null)}
      aria-describedby="pdf-preview-position"
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey || preview === null) return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          const next = preview + (event.key === 'ArrowLeft' ? -1 : 1);
          if (pages[next]) setPreview(next);
        }
      }}
      className="m-auto w-[min(92vw,60vh,36rem)] min-w-[min(88vw,17rem)] rounded-xl bg-subtle p-4 backdrop:bg-slate-900/60">
      {active && preview !== null && <>
        <div className="mb-3 flex items-center justify-between">
          <strong id="pdf-preview-position" aria-live="polite" aria-atomic="true">
            Page {preview + 1} of {pages.length}
            <span className="sr-only">, {active.file.name}, {active.turns * 90} degrees</span>
          </strong>
          <button type="button" className="btn-secondary" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <div role="img" aria-label={`${active.file.name}, ${active.turns * 90} degrees clockwise from original`}>
          <Sheet key={active.id} page={active} />
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2">
          <button type="button" className="btn-secondary aria-disabled:opacity-50" aria-keyshortcuts="ArrowLeft"
            aria-disabled={!preview} onClick={() => { if (preview > 0) setPreview(preview - 1); }}>Previous</button>
          <button type="button" className="btn-secondary aria-disabled:opacity-50" aria-keyshortcuts="ArrowRight"
            aria-disabled={preview + 1 === pages.length} onClick={() => { if (preview + 1 < pages.length) setPreview(preview + 1); }}>Next</button>
        </div>
      </>}
    </dialog>
  </>;
}
