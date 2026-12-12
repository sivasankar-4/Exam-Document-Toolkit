import { Link } from 'react-router-dom';
import { EXAM_CATEGORIES, categoryHasChecklists, examCategoryHref } from './ExamDirectory';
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
  { to: '/tools/photo', title: 'Photo Resizer', text: 'Set your photo’s width, height and file size to match your exam requirements.', icon: PhotoIcon },
  { to: '/tools/signature', title: 'Signature Resizer', text: 'Set a white background and resize your signature while keeping thin lines clear.', icon: SignatureIcon },
  { to: '/tools/thumb', title: 'Thumb Impression Resizer', text: 'Prepare your left or right thumb impression to match your exam requirements.', icon: ThumbIcon },
  { to: '/tools/declaration', title: 'Declaration Resizer', text: 'Prepare a photo of your handwritten declaration to match your exam requirements.', icon: DeclarationIcon },
  { to: '/tools/pdf', title: 'PDF Tools', text: 'Turn images into PDFs. Combine, split or rotate PDFs. Check file details or reduce file size.', icon: PdfIcon },
  { to: '/tools/custom', title: 'Set Image Size Yourself', text: 'Enter the required width, height and file size from your exam notice.', icon: CustomSpecIcon },
  { to: '/tools/pdf', title: 'Check a PDF', text: 'See its size and page count, and check if it opens. This does not check exam eligibility or acceptance by an exam authority.', icon: CheckDocumentIcon },
];

const FAQS = [
  {
    q: 'Are files I prepare for my application uploaded?',
    a: 'No. The applicant tools process them on this device. If you save a draft, its files and checklist confirmations are stored in this browser on this device.',
  },
  {
    q: 'Where do the file requirements come from?',
    a: 'We use and review the official instructions for each exam. If a requirement has not been checked, we do not show it as an official preset.',
  },
  {
    q: 'Does a pass mean the exam authority will accept my file?',
    a: 'A pass means your file meets the checks we can make: file type, file size, and image width and height. It does not guarantee acceptance. Check the latest official notice before you apply.',
  },
];

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="border-b border-line pb-10 pt-4 text-center">
        <h1 className="type-display mx-auto max-w-3xl">
          Prepare Documents for Supported Exams
        </h1>
        <p className="type-body-lg mx-auto mt-4 max-w-2xl text-secondary">
          Find requirements for supported exams, prepare your photo, signature and other documents,
          and check them before you apply.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Link to="/exams" className="btn-primary">Find your exam</Link>
          <Link to="/tools" className="btn-secondary">Explore document tools</Link>
        </div>
        <p className="mt-3 text-xs text-secondary">
          No applicant account needed. Application files are processed on this device.
        </p>
      </section>

      <section aria-labelledby="home-categories">
        <h2 id="home-categories" className="type-h3">Examination categories</h2>
        <p className="mt-1 text-sm text-secondary">
          Choose a category to see which exam checklists are available. Not every exam in a
          category is supported.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {EXAM_CATEGORIES.map(({ slug, label, icon: Icon }) => (
            categoryHasChecklists(slug) ? (
              <Link
                key={label}
                to={examCategoryHref(slug)}
                className="card flex flex-col items-center text-center text-lg font-bold text-navy transition-colors duration-150 hover:border-primary hover:bg-primary-subtle"
              >
                <Icon />
                {label}
              </Link>
            ) : (
              // Empty category (no profiles, no named pending exams): muted
              // with an honest "No checklists yet" line so the card does not
              // imply available checklists. It still links to the category
              // page, which states the availability (Phase 2, D6).
              <Link
                key={label}
                to={examCategoryHref(slug)}
                className="card flex flex-col items-center text-center text-lg font-bold text-secondary opacity-70 transition-colors duration-150 hover:border-primary hover:bg-primary-subtle"
              >
                <Icon />
                {label}
                <span className="text-sm font-normal">No checklists yet</span>
              </Link>
            )
          ))}
        </div>
      </section>

      <section aria-labelledby="home-how">
        <h2 id="home-how" className="type-h3">How it works</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            { title: '1. Choose your exam', text: 'For supported exams, see the document checklist on one page.', icon: StepFindIcon },
            { title: '2. Prepare your documents', text: 'Use the exam checklist to prepare your files on this device.', icon: StepPrepareIcon },
            { title: '3. Check and download', text: 'See which files pass or need changes. Download files one by one or all ready files in one ZIP.', icon: StepDownloadIcon },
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
        <h2 id="home-tools" className="type-h3">More document tools</h2>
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

      <section id="faq" aria-labelledby="home-faq">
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
