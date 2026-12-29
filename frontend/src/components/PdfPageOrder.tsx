import { useLayoutEffect, useRef, useState } from 'react';

interface Props {
  order: number[];
  count: number;
  onChange: (order: number[]) => void;
}

// Keep original page numbers stable. The list order is the export order.
export default function PdfPageOrder({ order, count, onChange }: Props) {
  const focusAfterEdit = useRef<string | null>(null);
  const [message, setMessage] = useState('');
  useLayoutEffect(() => {
    if (focusAfterEdit.current) {
      document.getElementById(focusAfterEdit.current)?.focus();
      focusAfterEdit.current = null;
    }
  }, [order]);

  function move(position: number, by: -1 | 1) {
    const target = position + by;
    if (target < 0 || target >= order.length) return;
    const next = order.slice();
    const page = order[position];
    [next[position], next[target]] = [next[target], page];
    focusAfterEdit.current = 'pdf-' + (by < 0 ? 'up-' : 'down-') + page;
    setMessage(`Page ${page + 1} moved to position ${target + 1} of ${order.length}.`);
    onChange(next);
  }

  function remove(position: number) {
    if (order.length === 1) return;
    const page = order[position];
    focusAfterEdit.current = 'pdf-up-' + (order[position + 1] ?? order[position - 1]);
    setMessage(`Removed page ${page + 1}. ${order.length - 1} remaining.`);
    onChange(order.filter(id => id !== page));
  }

  const changed = order.length !== count || order.some((id, index) => id !== index);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <strong>Page order ({order.length}/{count})</strong>
        <button type="button" className="btn-ghost" disabled={!changed} onClick={() => {
          focusAfterEdit.current = 'pdf-up-0';
          setMessage('Restored all pages in the original order.');
          onChange(Array.from({ length: count }, (_, i) => i));
        }}>Restore all</button>
      </div>
      <p className="text-sm text-secondary">Use the original PDF position, even if the printed number differs.</p>
      <p className="sr-only" role="status">{message}</p>
      <ol aria-label="Output page order" className="max-h-80 overflow-y-auto divide-y divide-line p-1">
        {order.map((id, pos) => (
          <li key={id} className="flex flex-wrap items-center gap-1 py-1">
            <span className="mr-auto font-medium">Page {id + 1}</span>
            <button type="button" id={'pdf-up-' + id} className="btn-secondary min-w-[44px] px-2 aria-disabled:opacity-50"
              aria-label={`Move page ${id + 1} up`} aria-disabled={pos === 0} onClick={() => move(pos, -1)}>Up</button>
            <button type="button" id={'pdf-down-' + id} className="btn-secondary min-w-[44px] px-2 aria-disabled:opacity-50"
              aria-label={`Move page ${id + 1} down`} aria-disabled={pos === order.length - 1} onClick={() => move(pos, 1)}>Down</button>
            <button type="button" className="btn-ghost px-1 text-danger" disabled={order.length === 1}
              aria-label={`Remove page ${id + 1}`} onClick={() => remove(pos)}>Remove</button>
          </li>
        ))}
      </ol>
    </div>
  );
}
