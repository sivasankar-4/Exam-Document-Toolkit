import { Link } from 'react-router-dom';
import type { DocumentRule } from '../modelB/api';
import {
  JEE_MAIN_PROFILE, JEE_MAIN_SCOPE_LABEL, printedFormat, printedSizeRange, sourcesForRule,
} from '../modelB/jeeMainProfile';

export const JEE_MAIN_REQUIREMENTS_PATH = '/exams/jee-main/requirements';
export const JEE_MAIN_PREPARE_PATH = '/exams/jee-main/prepare';

const REQUIREDNESS: Record<DocumentRule['requiredness'], string> = {
  REQUIRED: 'Required for every applicant',
  CONDITIONAL: 'Only if it applies to you',
  OPTIONAL: 'Optional',
};

function RequirementCard({ rule }: { rule: DocumentRule }) {
  const portal = rule.fulfillment === 'OFFICIAL_PORTAL';
  const sources = sourcesForRule(JEE_MAIN_PROFILE, rule);
  return (
    <article className="card space-y-2">
      <h3 className="type-h4">{rule.label}</h3>
      <p className="text-sm font-semibold">{REQUIREDNESS[rule.requiredness]}</p>
      {!portal && (
        <dl className="grid gap-1 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-semibold">Format</dt>
            <dd>{printedFormat(rule) ?? 'See the official bulletin'}</dd>
          </div>
          <div>
            <dt className="font-semibold">File size (as published by NTA)</dt>
            <dd>
              {printedSizeRange(rule) ?? 'See the official bulletin'}
              <span className="block text-xs text-secondary">
                The preparation workspace checks your file against this printed range,
                counting 1 kB as 1,000 bytes. NTA does not define the byte count, so a file
                very close to a limit carries a warning there.
              </span>
            </dd>
          </div>
        </dl>
      )}
      {portal && (
        <p className="text-sm">
          This step is completed on the official NTA application portal. There is no file to
          prepare or upload here.
        </p>
      )}
      {rule.instructions && <p className="text-sm">{rule.instructions}</p>}
      {sources.length > 0 && (
        <p className="text-xs text-secondary">
          Official source:{' '}
          {sources.slice(0, 2).map((source, index) => (
            <span key={source.key}>
              {index > 0 && '; '}
              <a className="text-primary underline" href={source.url} target="_blank" rel="noopener noreferrer">
                {source.title} — {source.locator}
              </a>
            </span>
          ))}
        </p>
      )}
    </article>
  );
}

/**
 * JEE Main requirements page: the exact document requirements recorded from
 * the official NTA bulletin research, in plain English — not a generic
 * checklist. This is a researched draft (see modelB/jeeMainProfile.ts); it is
 * not a Model B activated profile.
 */
export default function JeeMainRequirements() {
  const uploads = JEE_MAIN_PROFILE.rules.filter((rule) => rule.fulfillment !== 'OFFICIAL_PORTAL');
  const portalSteps = JEE_MAIN_PROFILE.rules.filter((rule) => rule.fulfillment === 'OFFICIAL_PORTAL');
  return (
    <section className="space-y-4">
      <Link className="text-primary underline" to="/exams/category/jee">JEE category</Link>
      <h1 className="type-h1">JEE Main 2027 — documents you need</h1>
      <p className="font-semibold">{JEE_MAIN_SCOPE_LABEL}</p>
      <div className="card space-y-2 text-sm">
        <p>
          These are the exact upload requirements published in the official{' '}
          <strong>NTA JEE Main 2027 Information Bulletin</strong> (Step 2) and the official NTA
          FAQ, researched and recorded by this site. Every requirement below names its official
          source.
        </p>
        <p>
          <strong>Please note:</strong> this page is a reviewed draft based on that research — it
          has not been activated through this site&apos;s verification workflow. The file-size
          ranges are checked in the preparation workspace exactly as NTA prints them; one caveat
          stays open — NTA does not define whether 1 kB means 1,000 or 1,024 bytes, so a file
          very close to a limit may be treated differently by the portal. Always confirm against the{' '}
          <a className="text-primary underline" href="https://jeemain.nta.nic.in/" target="_blank" rel="noopener noreferrer">
            official JEE Main website
          </a>{' '}
          before applying.
        </p>
      </div>

      <h2 className="type-h3">Files to upload with your application</h2>
      <div className="space-y-3">
        {uploads.map((rule) => <RequirementCard key={rule.documentKey} rule={rule} />)}
      </div>

      {portalSteps.length > 0 && (
        <>
          <h2 className="type-h3">Steps you complete on the NTA portal (no file here)</h2>
          <div className="space-y-3">
            {portalSteps.map((rule) => <RequirementCard key={rule.documentKey} rule={rule} />)}
          </div>
        </>
      )}

      <div className="card space-y-2">
        <h2 className="type-h3">Ready to prepare your files?</h2>
        <p className="text-sm">
          Open the preparation workspace: one card per document, the right tool opened with the
          published size range already filled in, and a check of every file before you download.
        </p>
        <Link to={JEE_MAIN_PREPARE_PATH} className="btn-primary">Prepare these documents</Link>
      </div>
    </section>
  );
}
