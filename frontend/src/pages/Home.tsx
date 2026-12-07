import { Link } from 'react-router-dom';
import { EXAM_CATEGORIES, examCategoryHref } from './ExamDirectory';
import {
  CheckDocumentIcon,
  CustomSpecIcon,
  DeclarationIcon,
  PdfIcon,
  PhotoIcon,
  SignatureIcon,
  StepDownloadIcon,
  StepFindIcon,
  StepPrepareIcon,
  ThumbIcon,
} from '../components/ToolIcons';

const TOOLS = [
  { to: '/tools/photo', title: 'Photo Maker', text: 'Crop, resize and compress a photograph to exact pixels and KB.', icon: PhotoIcon },
  { to: '/tools/signature', title: 'Signature Maker', text: 'Clean white background, exact size, thin strokes preserved.', icon: SignatureIcon },
  { to: '/tools/thumb', title: 'Thumb Impression Maker', text: 'Prepare a left/right thumb impression to specification.', icon: ThumbIcon },
  { to: '/tools/declaration', title: 'Declaration Maker', text: 'Prepare a handwritten declaration image to specification.', icon: DeclarationIcon },
  { to: '/tools/pdf', title: 'PDF Tools', text: 'Image to PDF, merge, split, rotate, inspect and compress.', icon: PdfIcon },
  { to: '/tools/custom', title: 'Image Compression & Custom Specification', text: 'Enter the exact dimensions and KB from your notification yourself.', icon: CustomSpecIcon },
  { to: '/tools/pdf', title: 'Check a Document', text: 'Validate a file against the recorded official rules, with reasons.', icon: CheckDocumentIcon },
];

const FAQS = [
  {
    q: 'Do I need an account?',
    a: 'No. There is no registration or login for applicants. You select your examination, prepare your documents and download them.',
  },
  {
    q: 'Are my documents uploaded to a server?',
    a: 'No. Photographs, signatures and PDFs are processed entirely in your browser, on your device. Nothing is stored by default.',
  },
  {
    q: 'Where do the size and dimension rules come from?',
    a: 'From official instructions for the exact exam, with the source recorded and the rules reviewed. Unverified specifications are never shown as official presets.',
  },
  {
    q: 'Does a PASS mean the authority will accept my file?',
    a: 'A PASS means the file satisfies the technical rules we could verify automatically (format, size, dimensions). It is not a guarantee of acceptance — always re-check the official notification.',
  },
];

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="border-b border-line pb-10 pt-4 text-center">
        <h1 className="type-display mx-auto max-w-3xl">
          Prepare Every Exam Document. Without the Hassle.
        </h1>
        <p className="type-body-lg mx-auto mt-4 max-w-2xl text-secondary">
          Find your examination requirements, prepare your photo, signature and documents, and
          validate everything before applying.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Link to="/exams" className="btn-primary">Find My Examination</Link>
          <Link to="/tools" className="btn-secondary">Explore Document Tools</Link>
        </div>
        <p className="mt-3 text-xs text-secondary">
          No sign-up. Your documents never leave your device.
        </p>
      </section>

      <section aria-labelledby="home-categories">
        <h2 id="home-categories" className="type-h3">Examination categories</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {EXAM_CATEGORIES.map(({ slug, label, icon: Icon }) => (
            <Link
              key={label}
              to={examCategoryHref(slug)}
              className="card flex flex-col items-center text-center text-xl font-bold text-navy transition-colors duration-150 hover:border-primary hover:bg-primary-subtle"
            >
              <Icon large />
              {label}
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="home-featured-exam">
        <h2 id="home-featured-exam" className="type-h3">Featured examination</h2>
        <Link
          to="/exams/jee-main"
          className="card mt-3 block transition-colors duration-150 hover:border-primary hover:bg-primary-subtle"
        >
          <p className="type-h4">JEE Main</p>
          <p className="mt-1 text-sm text-secondary">
            Exact document requirements from the official NTA bulletin — prepare and check
            your photo, signature and certificates on one page.
          </p>
        </Link>
      </section>

      <section aria-labelledby="home-how">
        <h2 id="home-how" className="type-h3">How it works</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            { title: '1. Select your examination', text: 'Pick your exam. One page shows exactly what it needs.', icon: StepFindIcon },
            { title: '2. Prepare the required documents', text: 'Read the verified checklist and prepare the files on this device.', icon: StepPrepareIcon },
            { title: '3. Validate and download', text: 'Every file is checked and explained. Download individually or all together as a ZIP.', icon: StepDownloadIcon },
          ].map((step) => (
            <li key={step.title} className="card">
              <step.icon />
              <p className="type-h4">{step.title}</p>
              <p className="mt-1 text-sm text-secondary">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="home-tools">
        <h2 id="home-tools" className="type-h3">Independent document tools</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOOLS.map((tool) => (
            <Link key={tool.title} to={tool.to} className="card transition-colors duration-150 hover:border-primary hover:bg-primary-subtle">
              <tool.icon />
              <p className="type-h4">{tool.title}</p>
              <p className="mt-1 text-sm text-secondary">{tool.text}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="card" aria-labelledby="home-privacy">
        <h2 id="home-privacy" className="type-h3">Privacy and trust</h2>
        <div className="mt-2 space-y-2 text-sm text-secondary">
          <p>
            Your photograph, signature and certificates are sensitive documents. This toolkit
            processes them <strong className="text-ink">in your browser only</strong> — they are not
            uploaded, not stored and not sent to any third party or AI service. Prepared files exist
            only in your browser tab's memory until you download them; closing the tab discards
            them.
          </p>
          <p>
            Validation checks a file against the technical rules recorded from the official
            notification — file format and signature, size, and dimensions. A PASS is a technical
            result, <strong className="text-ink">not a guarantee</strong> that an examination
            authority will accept the file. Read the{' '}
            <Link to="/privacy" className="font-medium text-primary underline">privacy policy</Link>.
          </p>
        </div>
      </section>

      <section aria-labelledby="home-faq">
        <h2 id="home-faq" className="type-h3">Frequently asked questions</h2>
        <div className="mt-3 space-y-3">
          {FAQS.map((faq) => (
            <details key={faq.q} className="card">
              <summary className="cursor-pointer font-semibold text-navy">{faq.q}</summary>
              <p className="mt-2 text-sm text-secondary">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
