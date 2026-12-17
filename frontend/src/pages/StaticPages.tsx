import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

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
      <p className="text-xs text-secondary">Last updated: 7 December 2026</p>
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
        <p>
          When you use a tool, you choose a document — a photo, a signature, a certificate or a
          PDF. The tool works on it in your browser, on your own device.
        </p>
      </Section>
      <Section heading="2. Why we process it">
        <p>
          So the document matches the size, format and other rules your exam asks for, and to show
          you whether it passes those rules.
        </p>
      </Section>
      <Section heading="3. Application files and drafts">
        <p>
          Files you prepare for your application are processed in your browser and are not sent to
          the configured server. If you choose Save Draft, the files and your checklist
          confirmations are saved in this browser on this device. There is no applicant account
          and no sign-up.
        </p>
      </Section>
      <Section heading="4. Progress in your browser">
        <p>
          The site may remember your progress — for example, which documents you have finished —
          only in your own browser. It stays on your device.
        </p>
      </Section>
      <Section heading="5. Cookies, advertising and analytics">
        <p>
          We use Vercel Web Analytics to count visits and see which pages are used, so we can
          improve the site. It does not use cookies, does not track you across other websites,
          and never sees your documents or anything you type into the tools.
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
          The site contacts its configured server to load exam information. Public requests can
          include the exam search text or exam IDs you choose, but not your application files.
          The server address depends on the site setup.
        </p>
        <p>
          Opening an official source or portal, or choosing a share option, contacts that external
          site. Share options send a pre-written message and the toolkit link, not your files.
        </p>
        <p>
          Admin sign-in details are kept in this browser tab's session storage and sent to the
          configured server with admin requests.
        </p>
        <p>
          The admin Import assistant sends an official notification PDF to the configured server
          for text extraction. Previewing it does not save the imported notice. If an admin saves
          it, the application database stores extracted details and evidence, not the original PDF.
        </p>
        <p>
          Temporary upload files and server logs may be handled by the hosting setup. This app does
          not specify how long they are kept.
        </p>
      </Section>
      <Section heading="7. Your choices">
        <p>
          Closing the tab clears files that you did not save as a draft. Saved drafts stay in this
          browser until you delete them or clear browser data. Drafts expire after 30 days and are
          removed the next time you open My Drafts or that exam page.
        </p>
      </Section>
      <Section heading="8. Changes to this policy">
        <p>If this policy changes, the new version will appear on this page with a new date.</p>
      </Section>
      <Section heading="9. Contact">
        <p>
          Questions about privacy? See the{' '}
          <Link to="/contact" className="font-medium inline-flex min-h-[44px] items-center py-2 text-primary underline">Contact / Support</Link>{' '}
          page.
        </p>
      </Section>
    </LegalPage>
  );
}

export function Terms() {
  return (
    <LegalPage title="Terms & Conditions" subtitle="The simple terms for using this site.">
      <Section heading="1. What this site does">
        <p>
          This site helps you prepare the documents an exam application asks for — photo,
          signature, thumb impression, handwritten declaration and PDFs — and checks them against
          the official rules.
        </p>
      </Section>
      <Section heading="2. Where the rules come from">
        <p>
          Every specification comes from the official notification for that exam, and we work to
          keep them exact. If anything here differs from the notification, the notification is
          correct.
        </p>
      </Section>
      <Section heading="3. A check is not a guarantee">
        <p>
          A pass on this site is a technical check only. It is not a guarantee that an authority
          will accept your file. The official notification and the authority's own portal are
          final.
        </p>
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
          Questions about these terms? See the{' '}
          <Link to="/contact" className="font-medium inline-flex min-h-[44px] items-center py-2 text-primary underline">Contact / Support</Link>{' '}
          page.
        </p>
      </Section>
    </LegalPage>
  );
}

export function About() {
  return (
    <LegalPage title="About Us" subtitle="What this site is, in plain words.">
      <Section heading="1. What it is">
        <p>
          Exam Document Toolkit helps applicants for Indian government and entrance exams prepare
          their application documents. Pick your exam, see exactly what it needs, prepare each
          document, and check it before you apply.
        </p>
      </Section>
      <Section heading="2. How specifications are verified">
        <p>
          Every rule is taken from the official notification for that exact exam, and the source
          is recorded with the rule. Nothing is guessed.
        </p>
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
    </LegalPage>
  );
}

export function Contact() {
  return (
    <LegalPage title="Contact / Support" subtitle="Support information and official sources.">
      <Section heading="1. Support availability">
        <p>
          No support email address is listed here. For exam requirements, use the official source
          links on the relevant exam page.
        </p>
      </Section>
      <Section heading="2. Protect your documents">
        <p>
          Do not share your actual photo, signature or certificates when asking about published
          requirements. They are not needed.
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
        <li>
          <strong className="text-ink">Pick your exam.</strong> One page shows exactly what it needs.
        </li>
        <li>
          <strong className="text-ink">Check the official requirements.</strong> The checklist shows
          every required document with the size, dimension and format rules recorded from the
          official notification, together with its source and verification status.
        </li>
        <li>
          <strong className="text-ink">Prepare your documents.</strong> Choose each original from
          your device. The applicant tools crop, resize and compress it in your browser; they do
          not send these files to a server.
        </li>
        <li>
          <strong className="text-ink">Validate the files.</strong> Every prepared file is checked
          against the technical rules — format, file signature, size and dimensions — and each
          result explains what passed, what needs your review, and what failed and how to fix it.
        </li>
        <li>
          <strong className="text-ink">Download and use them in your application.</strong> Download
          files one by one or together as a ZIP, then upload them to the official application
          portal yourself.
        </li>
      </ol>
      <h2 className="font-bold text-brand-900">The important limitation</h2>
      <p className="text-sm text-slate-600">
        Validation is a technical check against the recorded specification. It is not a guarantee
        that an examination authority will accept a file — appearance rules (for example, how a
        photograph looks) can only be confirmed by you, and the official notification always wins
        if anything disagrees.
      </p>
    </div>
  );
}
