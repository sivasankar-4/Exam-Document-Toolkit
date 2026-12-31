import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes, StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import ExamDirectory, { EXAM_CATEGORIES, examCategoryHref } from './ExamDirectory';
import Home from './Home';

describe('homepage hero (owner fixes 2026-12-07)', () => {
  it('provides one exam search and one link to browse all exams', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    expect(home).toContain('Prepare Documents for Supported Exams');
    expect(home).toContain('Find your exam, check its requirements and prepare your documents.');
    expect(home).toContain('No applicant account needed.');
    expect(home).not.toContain('Every Exam Document');
    expect(home).not.toContain('Ready in Minutes');
    expect(home).not.toContain('Without the Hassle');
    expect(home.match(/aria-label="Search exams"/g)).toHaveLength(1);
    expect(home.match(/href="\/exams"/g)).toHaveLength(1);
    const hero = home.split('</section>')[0];
    for (const path of ['photo', 'signature', 'pdf']) {
      const link = 'href="/tools/' + path + '"';
      expect(hero.split(link)).toHaveLength(2); // One shortcut before the categories.
      expect(home.split(link)).toHaveLength(3); // One shortcut and one full card.
      expect(home.indexOf(link)).toBeLessThan(home.indexOf('Examination categories'));
    }
  });

  it('uses everyday wording without hiding important check limits', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    expect(home).toContain('check its requirements');
    expect(home).toContain('Resize your photo to the required dimensions and file size');
    expect(home).toContain('A pass covers only the checks shown');
    expect(home).toContain('It does not guarantee acceptance.');
    expect(home).not.toContain('technical rules');
    expect(home).not.toContain('Validate a file');
  });
});

describe('homepage PDF inspection card', () => {
  it('describes generic PDF checks without implying exam acceptance', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    // The hero shortcut is separate from the one descriptive PDF card.
    const cards = home.split('aria-labelledby="home-tools"')[1].split('</section>')[0];
    expect(cards).toContain('PDF Tools');
    expect(home).not.toContain('>Check a PDF<');
    expect(cards.match(/href="\/tools\/pdf"/g)).toHaveLength(1);
    expect(cards).toContain('Check, combine, extract, rotate or compress PDFs.');
    expect(home).toContain('It does not guarantee acceptance.');
    expect(home).not.toContain('Check a Document');
    expect(home).not.toContain('Check your file against the official exam requirements');
  });
});

describe('public category navigation without notification fallback', () => {
  it('only links categories with usable checklists from home and the directory', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    const index = renderToStaticMarkup(<StaticRouter location="/exams"><ExamDirectory /></StaticRouter>);
    expect(new Set(EXAM_CATEGORIES.map(({ slug }) => slug)).size).toBe(9);
    for (const { slug } of EXAM_CATEGORIES) {
      const link = 'href="' + examCategoryHref(slug) + '"';
      if (['neet', 'other-entrance-exams'].includes(slug)) {
        expect(home).not.toContain(link);
        expect(index).not.toContain(link);
        continue;
      }
      expect(home).toContain(link);
      expect(index).toContain(link);
    }
    expect(index).toContain('Choose a category to see which exam checklists are available.');
    expect(index).toContain('Not every exam in a category is supported.');
    // Owner decision 2026-12-07: the JEE card never links to its category
    // path — it goes straight to the JEE Main page (see examCategoryHref).
    for (const markup of [home, index]) {
      expect(markup).not.toContain('href="/exams/category/jee"');
    }
    for (const markup of [home, index]) {
      expect(markup).not.toMatch(/href="\/(notifications|recruitments|exams\/legacy)/);
      expect(markup).not.toContain('Popular examinations');
    }
  });

  it('shows a selected category and its official source, with no tools button (it lives on the exam page)', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams/category/neet">
      <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
    </StaticRouter>);
    expect(html).toContain('>NEET</h1>');
    expect(html).toContain('Exam checklists are currently unavailable');
    expect(html).toContain('https://neet.nta.nic.in/');
    // Owner decision 2026-12-07: the "Independent document tools" button
    // moved from the category page to the top of the exam page.
    expect(html).not.toContain('href="/tools"');
    expect(html).not.toContain('Independent document tools');
    expect(html).not.toContain('/notifications/');
  });

  it('links the JEE category card straight to the JEE Main page, with no category step', () => {
    // Owner decision 2026-12-07: JEE is one exam with one page — the card
    // links directly to /exams/jee-main, and /exams/category/jee itself
    // redirects there in App.tsx, so there is no JEE category page to open.
    const index = renderToStaticMarkup(<StaticRouter location="/exams"><ExamDirectory /></StaticRouter>);
    expect(index).toContain('href="/exams/jee-main"');
    expect(index).not.toContain('href="/exams/category/jee"');
    expect(index).not.toContain('View JEE Main document requirements');
  });

  it('hides the waiting page until a NEET checklist is available', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    const index = renderToStaticMarkup(<StaticRouter location="/exams"><ExamDirectory /></StaticRouter>);
    for (const markup of [home, index]) {
      expect(markup).not.toContain('href="/exams/neet"');
      expect(markup).not.toContain('href="/exams/category/neet"');
    }
  });

  it('does not present an unknown category as a supported checklist', () => {
    const html = renderToStaticMarkup(<StaticRouter location="/exams/category/unknown">
      <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
    </StaticRouter>);
    expect(html).toContain('This examination category was not found');
    expect(html).toContain('href="/exams"');
  });
});

describe('category cards — small pictogram, big label (owner correction, 2026-12-07)', () => {
  it('renders the standard small tile (no large tile) with a text-lg bold label on home and directory', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    const index = renderToStaticMarkup(<StaticRouter location="/exams"><ExamDirectory /></StaticRouter>);
    for (const markup of [home, index]) {
      expect(markup).toContain('tool-icon-tile');
      expect(markup).not.toContain('tool-icon-tile-lg');
      expect(markup).toContain('text-lg font-bold');
      expect(markup).not.toContain('text-xl font-bold');
    }
  });

  it('draws the JEE pictogram as a flask, not the old atom ellipses', () => {
    const home = renderToStaticMarkup(<StaticRouter location="/"><Home /></StaticRouter>);
    expect(home).not.toContain('<ellipse');
    // Flask: rim line + neck/shoulder outline path from the redrawn JeeIcon.
    expect(home).toContain('M16 5h16');
    expect(home).toContain('M20 5v10.5L10.8 39');
  });
});

describe('UPSC category page — CDS and NDA wired, the rest pending (2026-12-07)', () => {
  const html = renderToStaticMarkup(<StaticRouter location="/exams/category/upsc">
    <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
  </StaticRouter>);

  it('lists the two researched UPSC exams, each linking to its own page', () => {
    for (const slug of ['upsc-cds', 'upsc-nda']) {
      expect(html).toContain('href="/exams/' + slug + '"');
    }
  });

  it('names the unpublished and unverified UPSC exams honestly — no page, no specs', () => {
    expect(html).toContain('Civil Services Examination 2027');
    expect(html).toContain('Indian Forest Service 2027');
    expect(html.match(/13 January 2027/g)).toHaveLength(2);
    expect(html).toContain('IES / ISS 2027');
    expect(html).toContain('Combined Medical Services 2027');
    expect(html).toContain('CDS (II) 2027');
    expect(html).toContain('Unverified since 7 December 2026.');
    expect(html).toContain('CISF AC (Exe) LDCE 2027');
    expect(html).toContain('Notice not yet verified.');
    expect(html).not.toContain('href="/exams/upsc-cse"');
    expect(html).not.toContain('href="/exams/cisf-ldce"');
    const cseCard = html.slice(html.indexOf('Civil Services Examination 2027'));
    expect(cseCard.slice(0, cseCard.indexOf('</div>'))).not.toContain('KB');
  });
});

describe('Railways category page — ALP wired, the rest pending verification (2026-12-07)', () => {
  const html = renderToStaticMarkup(<StaticRouter location="/exams/category/railways">
    <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
  </StaticRouter>);

  it('links the one verified railway exam (ALP, CEN 01/2026) to its own page', () => {
    expect(html).toContain('href="/exams/rrb-alp"');
  });

  it('names the unverified railway exams as not yet verified — no page, no specs', () => {
    expect(html).toContain('RRB NTPC');
    expect(html).toContain('RRB Group D (Level 1)');
    expect(html).toContain('RRB Junior Engineer');
    expect(html).toContain('RRB CEN 09/2026 (Isolated Categories)');
    expect(html).toContain('Notice not yet verified.');
    expect(html).not.toContain('href="/exams/rrb-ntpc"');
    expect(html).not.toContain('href="/exams/rrb-group-d"');
    const ntpcCard = html.slice(html.indexOf('RRB NTPC'));
    expect(ntpcCard.slice(0, ntpcCard.indexOf('</div>'))).not.toContain('KB');
  });
});

describe('Banking category page — six wired exams, RBI pending (2026-12-07)', () => {
  const html = renderToStaticMarkup(<StaticRouter location="/exams/category/banking">
    <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
  </StaticRouter>);

  it('lists the six researched banking exams, each linking to its own page', () => {
    for (const slug of ['ibps-po', 'ibps-clerk', 'ibps-rrb-po', 'ibps-rrb-clerk', 'sbi-po', 'sbi-clerk']) {
      expect(html).toContain('href="/exams/' + slug + '"');
    }
  });

  it('names the RBI exams as not yet verified — no page, no specs', () => {
    expect(html).toContain('RBI Assistant');
    expect(html).toContain('RBI Grade B');
    expect(html).toContain('Notice not yet verified.');
    expect(html).not.toContain('href="/exams/rbi-assistant"');
    expect(html).not.toContain('href="/exams/rbi-grade-b"');
    const rbiCard = html.slice(html.indexOf('RBI Assistant'));
    expect(rbiCard.slice(0, rbiCard.indexOf('</div>'))).not.toContain('KB');
  });

  it('links RBI cards to the Reserve Bank of India, not IBPS (live-QA fix 2026-12-12)', () => {
    for (const label of ['RBI Assistant', 'RBI Grade B']) {
      const card = html.slice(html.indexOf(label));
      const cardHtml = card.slice(0, card.indexOf('</ul>'));
      expect(cardHtml).toContain('href="https://rbi.org.in/"');
      expect(cardHtml).toContain('Reserve Bank of India official site');
      expect(cardHtml).not.toContain('ibps.in');
    }
  });
});

describe('SSC category page — all nine SSC exams (2026-12-07)', () => {
  const html = renderToStaticMarkup(<StaticRouter location="/exams/category/ssc">
    <Routes><Route path="/exams/category/:categorySlug" element={<ExamDirectory />} /></Routes>
  </StaticRouter>);

  it('lists the seven researched SSC exams, each linking to its own page', () => {
    for (const slug of ['ssc-cgl', 'ssc-chsl', 'ssc-selection-post', 'ssc-stenographer', 'ssc-je', 'ssc-jht', 'ssc-cpo']) {
      expect(html).toContain('href="/exams/' + slug + '"');
    }
  });

  it('names MTS & Havaldar and GD Constable as not yet published — no page, no specs', () => {
    expect(html).toContain('SSC MTS &amp; Havaldar 2026');
    expect(html).toContain('SSC GD Constable 2027');
    expect(html).toContain('Notice not yet verified.');
    // The pending cards must not route anywhere or carry invented specs.
    expect(html).not.toContain('href="/exams/ssc-mts"');
    expect(html).not.toContain('href="/exams/ssc-gd-constable"');
    const gdCard = html.slice(html.indexOf('SSC GD Constable 2027'));
    expect(gdCard.slice(0, gdCard.indexOf('</div>'))).not.toContain('KB');
  });
});
