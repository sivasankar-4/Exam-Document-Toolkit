import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ResultGuide } from '../components/WorkedExamples';

function Maintainer() {
  return (
    <p>Siva maintains ExamDocs, an independent toolkit for students preparing exam documents.
      The support inbox is monitored. Email{' '}
      <a className="inline-block break-all py-3 text-primary underline" href="mailto:buildwithai9090@gmail.com">buildwithai9090@gmail.com</a>.
    </p>
  );
}

// One shared pattern for the legal and company pages: big bold title, one
// short subtitle, a single narrow centred column, numbered sections with
// bold headings, short plain paragraphs. No sidebar, no table of contents.
function LegalPage({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="card mx-auto w-full max-w-[720px] space-y-6 px-5 py-8 sm:px-8">
      <div>
        <h1 className="type-h1">{title}</h1>
        <p className="mt-2 text-sm text-secondary">{subtitle}</p>
      </div>
      {children}
      <p className="text-xs text-secondary">Last updated: 26 December 2026</p>
    </div>
  );
}

function Section({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="type-h4">{heading}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-secondary">{children}</div>
    </section>
  );
}

export function Privacy() {
  return (
    <LegalPage title="Privacy Policy" subtitle="How your documents are handled, in plain words.">
      <Section heading="1. What we process">
        <p>The tools work with the images and PDFs you choose in your browser.</p>
      </Section>
      <Section heading="2. Why we process it">
        <p>We help you prepare documents and check them against the settings shown.</p>
      </Section>
      <Section heading="3. Application files and drafts">
        <p>Application files are processed on this device and are not sent to our server. When you save a draft, your files, answers and checklist confirmations stay in this browser. No applicant account is required.</p>
      </Section>
      <Section heading="4. Progress in your browser">
        <p>Checklist progress and download summaries may also be stored in your browser.</p>
      </Section>
      <Section heading="5. Cookies, advertising and analytics">
        <p>
          We use Vercel Web Analytics to count visits and see which pages are used, so we can
          improve the site. It does not use cookies, does not track you across other websites,
          and may record which exam page you visit. We do not send application files to Analytics.
        </p>
        <p>
          The app itself does not set tracking cookies. This site may display advertising served
          by Google AdSense. Google and its partners may use cookies to serve ads based on your
          visits to this and other websites. You can opt out of personalised advertising at{' '}
          <a href="https://www.google.com/settings/ads" target="_blank" rel="noreferrer">
            Google Ads Settings
          </a>
          . External sites you choose to visit may use their own cookies.
        </p>
      </Section>
      <Section heading="6. Third parties">
        <p>
          To load exam information, the site may send your search text or the exam you select to our server.
        </p>
        <p>
          Opening an official source or portal, or choosing a share option, contacts that external
          site. Share options send a pre-written message and the toolkit link, not your files.
        </p>
        <p>
          <strong>Administrators</strong> — Signing in sends your credentials to the server. This tab stores a session token and sends it with authenticated admin requests.
        </p>
        <p>
          The admin Import assistant sends an official notification PDF to our server
          for text extraction. Previewing it does not save the imported notice. If an admin saves
          it, the application database stores extracted details and evidence, not the original PDF.
        </p>
        <p>
          Temporary upload files and server logs may be handled by the hosting setup. This app does
          not specify how long they are kept.
        </p>
      </Section>
      <Section heading="7. Your choices">
        <p>You can delete saved drafts or clear your browser data. Drafts expire 30 days after the last save and are removed the next time you open My Drafts or that exam page. Closing the tab clears unsaved work in the app.</p>
      </Section>
      <Section heading="8. Changes to this policy">
        <p>If this policy changes, the new version will appear on this page with a new date.</p>
      </Section>
      <Section heading="9. Contact">
        <p>
          For privacy questions, see{' '}
          <Link to="/contact" className="font-medium inline-flex min-h-[44px] items-center py-2 text-primary underline">Contact / Support</Link>{' '}
          for the support address. Do not attach personal documents.
        </p>
      </Section>
    </LegalPage>
  );
}

export function Terms() {
  return (
    <LegalPage title="Terms & Conditions" subtitle="The simple terms for using this site.">
      <Section heading="1. What this site does">
        <p>Prepare images and PDFs for your application and check the requirements listed for supported exams.</p>
      </Section>
      <Section heading="2. Where the rules come from">
        <p>Exam guidance is based on official notices. You can also enter your own settings. If instructions differ, follow the current official notice.</p>
      </Section>
      <Section heading="3. A check is not a guarantee">
        <p>A pass covers only the checks shown. The exam authority decides whether to accept your file. Follow its official notice and portal instructions.</p>
      </Section>
      <Section heading="4. Acceptable use">
        <p>
          Use this site lawfully, and only for your own application documents. Do not misuse the
          site or try to damage it.
        </p>
      </Section>
      <Section heading="5. No account, no fees">
        <p>As currently offered, the site is free for applicants and needs no account.</p>
      </Section>
      <Section heading="6. Changes to these terms">
        <p>If these terms change, the new version will appear on this page with a new date.</p>
      </Section>
      <Section heading="7. Contact">
        <p>
          For questions about these terms, see{' '}
          <Link to="/contact" className="font-medium inline-flex min-h-[44px] items-center py-2 text-primary underline">Contact / Support</Link>{' '}
          for the support address. Do not attach personal documents.
        </p>
      </Section>
    </LegalPage>
  );
}

export function About() {
  return (
    <LegalPage title="About Us" subtitle="Document preparation for Indian government and entrance exams.">
      <Section heading="1. What you can do">
        <p>Choose a supported exam, review its checklist and prepare your files before applying.</p>
      </Section>
      <Section heading="2. Exam guidance">
        <p>Use the source links in each checklist to compare the guidance with the current official notice.</p>
      </Section>
      <Section heading="3. How it is designed">
        <p>
          Applicant document tools process files in your browser. You do not need an applicant
          account. If you save a draft, its files are stored in this browser on this device.
        </p>
      </Section>
      <Section heading="4. What it is not">
        <p>
          This site is not run by any examination authority or government body, and is not
          affiliated with one. Always confirm the rules in the official notification.
        </p>
      </Section>
      <Section heading="5. Who maintains ExamDocs">
        <Maintainer />
        <Link className="inline-block py-3 underline" to="/contact">How to report an incorrect requirement</Link>
      </Section>
    </LegalPage>
  );
}

export function Contact() {
  return (
    <LegalPage title="Contact / Support" subtitle="Support information and official sources.">
      <Section heading="1. Report an incorrect requirement">
        <Maintainer />
        <p>Compare the checklist with the official source links on the relevant exam page. Include the exam, year or session, document name and the ExamDocs page URL. Tell us what the checklist says and what you expected instead.</p>
        <p>Include the public notice or correction link and the page or annexure number. For a tool error, give your browser, steps and error message.</p>
      </Section>
      <Section heading="2. Protect your documents">
        <p>
          Do not share your actual photo, signature or certificates when asking about published
          requirements. Leave out application numbers, IDs, passwords and private links. Your email service sends your address and message to the support inbox. The tools do not attach your files.
        </p>
      </Section>
    </LegalPage>
  );
}

export function HowItWorks() {
  return (
    <div className="card max-w-reading space-y-3">
      <h1 className="type-h1">How it works</h1>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600">
        <li><strong className="text-ink">Choose your exam.</strong> Check the document list and official sources.</li>
        <li><strong className="text-ink">Prepare your files.</strong> Resize images or work with PDFs in your browser. You can save your checklist as a draft.</li>
        <li><strong className="text-ink">Check and download.</strong> The tools identify file type from the contents and check size and dimensions where available. PASS means the checks performed passed. REVIEW means you should check the flagged item yourself. FAIL means you need to fix the file and check again. Download files individually or as a ZIP.</li>
      </ol>
      <ResultGuide />
      <h2 className="font-bold text-brand-900">Before submitting</h2>
      <p className="text-sm text-slate-600">
        Check appearance and content yourself. A pass cannot guarantee acceptance.
        Follow the current official notice and submit your files on the official portal.
      </p>
    </div>
  );
}
