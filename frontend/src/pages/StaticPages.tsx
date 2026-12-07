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
      <Section heading="3. What we never store">
        <p>
          Your documents are never uploaded to a server and never kept by us. There is no
          applicant account and no sign-up.
        </p>
      </Section>
      <Section heading="4. Progress in your browser">
        <p>
          The site may remember your progress — for example, which documents you have finished —
          only in your own browser. It stays on your device.
        </p>
      </Section>
      <Section heading="5. Cookies">
        <p>We do not use tracking cookies.</p>
      </Section>
      <Section heading="6. Third parties">
        <p>Your documents are not sent to any third party.</p>
      </Section>
      <Section heading="7. Your choices">
        <p>
          Close the tab and your documents are gone. To remove saved progress, clear your browser
          data.
        </p>
      </Section>
      <Section heading="8. Changes to this policy">
        <p>If this policy changes, the new version will appear on this page with a new date.</p>
      </Section>
      <Section heading="9. Contact">
        <p>
          Questions about privacy? See the{' '}
          <Link to="/contact" className="font-medium text-primary underline">Contact / Support</Link>{' '}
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
          <Link to="/contact" className="font-medium text-primary underline">Contact / Support</Link>{' '}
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
          Everything runs in your browser. There is no login, and your documents are never
          stored.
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
    <LegalPage title="Contact / Support" subtitle="How to reach us, and what to tell us.">
      <Section heading="1. How support works">
        <p>
          Write to us if a specification looks wrong, a file fails when it should pass, or an exam
          is missing. We read every message, and wrong specifications are fixed.
        </p>
      </Section>
      <Section heading="2. What to include">
        <ul className="list-disc space-y-1 pl-5">
          <li>The exam name.</li>
          <li>The notification name or number.</li>
          <li>What went wrong.</li>
          <li>Your device and browser.</li>
        </ul>
        <p>
          Never send your actual photo, signature or certificates. Support never needs your
          documents.
        </p>
      </Section>
      <Section heading="3. Contact channel">
        <p className="rounded border border-line bg-subtle px-4 py-3 font-medium text-ink">
          Support email: [Support email to be added]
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
          <strong className="text-ink">Prepare your documents.</strong> Upload each original on
          your device; the tools crop, resize and compress it in your browser. Nothing is uploaded
          to a server.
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
