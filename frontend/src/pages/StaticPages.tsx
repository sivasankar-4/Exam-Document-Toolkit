export function Privacy() {
  return (
    <div className="card space-y-3">
      <h1 className="type-h1">Privacy policy</h1>
      <p className="text-sm text-slate-600">Last updated: 30 November 2026.</p>
      <h2 className="font-bold text-brand-900">Your documents stay on your device</h2>
      <p className="text-sm text-slate-600">
        Photographs, signatures, thumb impressions, declarations and PDFs are processed entirely in
        your browser. They are not uploaded to our servers, not stored, and not shared with any third
        party or AI service. Prepared files exist only in your browser's memory until you download
        them; closing the tab discards them.
      </p>
      <h2 className="font-bold text-brand-900">What the server stores</h2>
      <p className="text-sm text-slate-600">
        The server stores only examination metadata: authorities, examinations, recruitments,
        notifications and their document specifications, together with the official source and
        verification record for each specification. It contains no applicant documents and no
        applicant accounts — applicants never register or log in.
      </p>
      <h2 className="font-bold text-brand-900">Browser storage</h2>
      <p className="text-sm text-slate-600">
        No document images or files are ever written to browser storage. Prepared files exist only
        in the memory of the open browser tab and are discarded when the tab closes — download
        anything you need before closing it. The only browser storage the site itself uses is in
        the separate admin area, where a signed-in administrator's session credentials are kept in
        session storage until they sign out.
      </p>
      <h2 className="font-bold text-brand-900">Administrators</h2>
      <p className="text-sm text-slate-600">
        Specification administrators sign in to manage examination data. Their actions are recorded
        in an audit log (who changed what, and when) that never contains applicant documents.
      </p>
      <h2 className="font-bold text-brand-900">Contact</h2>
      <p className="text-sm text-slate-600">
        Questions about privacy can be sent through the contact page.
      </p>
    </div>
  );
}

export function Terms() {
  return (
    <div className="card space-y-3">
      <h1 className="type-h1">Terms of use</h1>
      <p className="text-sm text-slate-600">Last updated: 30 November 2026.</p>
      <h2 className="font-bold text-brand-900">What this service does</h2>
      <p className="text-sm text-slate-600">
        The Exam Document Toolkit prepares application documents (photographs, signatures, thumb
        impressions, declarations and PDFs) to the technical specifications published in official
        examination notifications, and validates the results against those specifications.
      </p>
      <h2 className="font-bold text-brand-900">What it does not do</h2>
      <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>It does not submit applications to any examination authority or government portal.</li>
        <li>It does not guarantee that an authority will accept a prepared file. Validation is a technical check, not an acceptance promise.</li>
        <li>It does not create, generate or alter photographs, signatures, fingerprints or handwriting. It only crops, resizes, compresses and formats your own original documents.</li>
        <li>It does not verify the authenticity of certificates or identity documents.</li>
      </ul>
      <h2 className="font-bold text-brand-900">Your responsibility</h2>
      <p className="text-sm text-slate-600">
        Always compare the prepared file and its specification against the official notification for
        your examination before submitting. If a specification here disagrees with the official
        notification, the official notification is correct — please report the difference through the
        contact page.
      </p>
      <h2 className="font-bold text-brand-900">Availability</h2>
      <p className="text-sm text-slate-600">
        The service is provided as-is, free of charge for applicants. Specifications are added only
        after verification against an official source.
      </p>
    </div>
  );
}

export function Contact() {
  return (
    <div className="card space-y-3">
      <h1 className="type-h1">Contact & support</h1>
      <p className="text-sm text-slate-600">
        Use this page for: a specification that disagrees with an official notification, a document
        that fails validation unexpectedly, or a request to add a newly published notification.
      </p>
      <div className="rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
        <p className="font-semibold">Before you write in, please have ready:</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>The examination name and notification identifier.</li>
          <li>The page of the official notification that states the document rule.</li>
          <li>What the tool produced (file size / dimensions shown in the validation result).</li>
        </ul>
        <p className="mt-3">
          Never send your actual photograph, signature or certificates by email for support — the
          tool works entirely on your device, and support never needs your documents.
        </p>
      </div>
      <p className="text-sm text-slate-600">
        A public support email address will be published here at launch. Until then, specification
        corrections are handled by the administrators through the admin platform.
      </p>
    </div>
  );
}

export function HowItWorks() {
  return (
    <div className="card max-w-reading space-y-3">
      <h1 className="type-h1">How it works</h1>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600">
        <li>
          <strong className="text-ink">Select your examination.</strong> Find the examination, then
          the exact recruitment and notification you are applying under — document rules differ
          between notifications of the same exam.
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

export function About() {
  return (
    <div className="card max-w-reading space-y-3">
      <h1 className="type-h1">About</h1>
      <p className="text-sm text-slate-600">
        The Exam Document Toolkit helps applicants for Indian government and entrance examinations
        prepare the documents an application form asks for — photograph, signature, thumb
        impression, handwritten declaration and certificates — to the exact technical rules in the
        official notification for their examination.
      </p>
      <p className="text-sm text-slate-600">
        Specifications are never invented: a notification's rules appear here only after an
        administrator has recorded them from the official source, with the source and verification
        recorded alongside. Document processing happens in the applicant's own browser, with no
        account and no document storage. If a specification here disagrees with an official
        notification, the notification is correct — please report it through the contact page so it
        can be corrected.
      </p>
    </div>
  );
}
