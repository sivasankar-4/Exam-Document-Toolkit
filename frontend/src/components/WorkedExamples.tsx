import { Link } from 'react-router-dom';

const examples = {
  photo: {
    title: 'A photo over the size limit',
    result: 'A 600 × 800 JPEG was 233,768 bytes. With a 200 KB maximum it failed. Encoding the same image at lower quality gave 193,210 bytes at the same dimensions, inside the 10–200 KB range.',
    action: 'Keep the original. Try a smaller file size before cropping. Zoom in on the eyes and hairline. If the face looks blurred, start again from the original.',
    limit: 'The resizer cannot confirm identity, background, recency or how much of the frame your face occupies.',
  },
  signature: {
    title: 'A signature scan over the size limit',
    result: 'A 500 × 200 test JPEG was 124,677 bytes. With a 100 KB maximum it failed. Lowering JPEG quality kept the dimensions and produced 71,183 bytes, inside the 10–100 KB range.',
    action: 'Leave space around the first and last strokes. Compare the new copy at full size. If thin lines break up, rescan in better light.',
    limit: 'The tool cannot verify handwriting, ink colour, authenticity or the physical size of the signature on paper.',
  },
};

export function ImageExample({ kind }: { kind: 'photo' | 'signature' | 'thumb' | 'declaration' }) {
  if (kind === 'thumb' || kind === 'declaration') return (
    <p className="text-sm">{kind === 'thumb'
      ? 'Check the required hand and inspect the ridges at full size. The tool cannot identify the finger or verify print quality.'
      : 'Compare each word with the notice. The tool cannot check the wording, language or handwriting.'}</p>
  );
  const example = examples[kind];
  return (
    <details className="space-y-2 text-sm">
      <summary className="cursor-pointer py-3 font-semibold">{example.title}</summary>
      <p>{example.result}</p>
      <p>{example.action}</p>
      <p>{example.limit}</p>
      <p>These are synthetic JPEG tests using the <Link className="underline" to="/exams/jee-main">JEE Main 2027 checklist</Link> size ranges. The pixels are examples. Your file size will depend on the image and encoder.</p>
    </details>
  );
}

export function PdfExample() {
  return (
    <details className="space-y-2 text-sm">
      <summary className="cursor-pointer py-3 font-semibold">When compression helps</summary>
      <p>We tested a ten-page PDF with one line of text per page and an example limit of 4 KB (4,000 bytes). It started at 6,119 bytes. After compression it was about 2,680 bytes. We reopened it and counted all ten pages.</p>
      <p>This example saved space by repacking PDF objects. A scanned certificate can stay just as large. If it does, try a smaller scan, check every stamp and page, then check the size again.</p>
      <p>Opening a PDF and counting pages cannot confirm legibility, correct document order, authenticity or acceptance. Keep the signed original. Editing a digitally signed PDF can invalidate its signature.</p>
    </details>
  );
}

export function ResultGuide() {
  return (
    <section className="space-y-2 text-sm">
      <h2 className="font-bold">Reading a file check</h2>
      <p>Suppose you set a 200 KB maximum. ExamDocs counts 1 KB as 1,000 bytes.</p>
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>FAIL</strong> — 200,001 bytes is one byte over. Re-encode the original and check again, even if a rounded display says 200 KB.</li>
        <li><strong>PASS</strong> — 193,210 bytes passes that size check. The portal may still reject an unclear photo.</li>
        <li><strong>REVIEW</strong> — the same file can need a human check for a white background. Inspect the edges and shadows against the notice before confirming.</li>
      </ul>
      <p>On a checklist, open Details to find the failed requirement. A failed file stays out of the ZIP. Saving a copy in a standalone tool does not make it eligible.</p>
    </section>
  );
}
