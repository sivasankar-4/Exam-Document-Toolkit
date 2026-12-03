import { useState } from 'react';
import ImageToolPage from './ImageToolPage';
import type { ImageToolVariant } from '../components/ImageTool';

const OPTIONS: Array<{ id: ImageToolVariant; label: string }> = [
  { id: 'photo', label: 'Photograph' },
  { id: 'signature', label: 'Signature' },
  { id: 'thumb', label: 'Thumb impression' },
  { id: 'declaration', label: 'Handwritten declaration' },
];

/**
 * Independent custom-specification entry point: the user picks the document
 * kind, then enters the exact dimensions and size range from their own
 * official notification. Nothing is pre-filled with invented official values.
 */
export default function CustomSpecPage() {
  const [variant, setVariant] = useState<ImageToolVariant>('photo');
  return (
    <div className="space-y-5">
      <div>
        <h1 className="type-h1">Custom specification</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          For examinations whose notification is not published here yet: choose the document type,
          then type the exact dimensions (pixels) and file-size range (KB) printed in your official
          notification.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => setVariant(o.id)}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium ${variant === o.id ? 'border-brand-600 bg-brand-700 text-white' : 'border-slate-300 bg-white text-slate-700'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
      <ImageToolPage key={variant} variant={variant} />
    </div>
  );
}
