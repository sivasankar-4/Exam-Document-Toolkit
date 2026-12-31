import { useCompactLayout } from './useCompactLayout';

const guides = {
  image: ['Choose an image and set limits', 'Prepare your file', 'Check before downloading',
    'A 60 KB image exceeds a 50 KB maximum. Reduce quality and prepare it again.'],
  inspect: ['Set a maximum size if needed', 'Choose a PDF', 'Review the checks',
    'A 600 KB file exceeds a 500 KB limit. Try compression, then check the new file.'],
  images: ['Select images', 'Arrange and preview pages', 'Create and download the PDF',
    'Move the front image above the back image. The front becomes page 1 and the back becomes page 2.'],
  merge: ['Select PDFs', 'Check the file order', 'Merge and download',
    'A two-page PDF followed by a one-page PDF produces three pages in that order.'],
  split: ['Choose a PDF', 'Select pages', 'Extract and download',
    'Enter 2-3 for a five-page file to create a PDF with only pages 2 and 3.'],
  organize: ['Choose a PDF', 'Move or remove pages', 'Create and check your PDF',
    'Move page 3 above page 2, then remove page 1. A three-page original becomes a PDF with pages 3 and 2, in that order.'],
  splitZip: ['Choose a PDF', 'Create and download the ZIP', 'Extract and check each PDF',
    'A three-page PDF gives you three one-page PDFs. Use Extract on the ZIP in your file manager to open them.'],
  a4: ['Choose a PDF', 'Fit the pages to A4', 'Review the copy before printing',
    'A wide certificate stays landscape. A tall page stays portrait. Fitting the visible area may add white margins or reduce text size. Hidden content outside a crop may remain in the PDF. This tool cannot redact it.'],
  rotate: ['Choose a PDF', 'Choose an angle for all pages', 'Rotate and download',
    'A quarter turn rotates every page in the PDF, including pages that were already upright.'],
  compress: ['Choose a PDF', 'Try compression', 'Compare file sizes',
    'If 600 KB becomes 540 KB, you save 60 KB. If the result is equal or larger, keep the original.'],
};

export default function ToolSteps({ mode }: { mode: keyof typeof guides }) {
  const [first, second, third, example] = guides[mode];
  const compact = useCompactLayout();
  const steps = (
    <ol aria-label="How to use this tool" className="list-decimal space-y-1 pl-5 sm:grid sm:grid-cols-3 sm:gap-6 sm:space-y-0">
      {[first, second, third].map(step => <li key={step}>{step}</li>)}
    </ol>
  );
  if (compact) return (
    <details key={mode} className="space-y-2 text-sm">
      <summary className="cursor-pointer py-3 font-semibold text-primary">How to use this tool</summary>
      {steps}
      <p>{example}</p>
    </details>
  );
  return (
    <div className="space-y-1 text-sm">
      {steps}
      <details key={mode}>
        <summary className="w-fit cursor-pointer py-3 font-semibold text-primary">Example outcome</summary>
        <p className="rounded-lg border border-line p-3">{example}</p>
      </details>
    </div>
  );
}
