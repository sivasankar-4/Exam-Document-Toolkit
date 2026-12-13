import { Link } from 'react-router-dom';

/**
 * NEET page (owner decision 2026-12-07): NEET has no sub-examinations, so
 * its category card links straight here — the same direct route JEE uses.
 *
 * NTA has not published the NEET UG 2027 information bulletin yet (checked
 * 2026-12-07: neet.nta.nic.in still carries only the 2026 bulletin), so
 * this page deliberately contains NO document requirements, sizes or
 * specifications — it is an honest waiting state, and nothing from the
 * older 2026 cycle is presented here. When the 2027 bulletin is published
 * and its requirements are researched, NEET gets a profile entry
 * (modelB/profiles.ts) and the standard combined exam page replaces this
 * one.
 */
export default function NeetPage() {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-4">
          <Link className="inline-flex min-h-[44px] items-center py-2 text-primary underline" to="/exams">All examinations</Link>
          <h1 className="type-h1">NEET</h1>
          <p>Document requirements for NEET UG 2027 are not yet confirmed in an official NTA bulletin.</p>
        </div>
        <Link className="btn-primary" to="/tools">Independent document tools</Link>
      </div>

      <div className="card space-y-2">
        <p role="status">The official NEET UG 2027 bulletin is not published yet.</p>
        <p>When NTA publishes it, the exact document requirements will appear here.</p>
        <p>
          <a
            className="btn-secondary"
            href="https://neet.nta.nic.in/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Official NEET website
          </a>
        </p>
      </div>
    </section>
  );
}
