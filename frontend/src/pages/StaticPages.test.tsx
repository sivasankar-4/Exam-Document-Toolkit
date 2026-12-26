import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { About, Contact, HowItWorks, Privacy } from './StaticPages';

it('explains each result and the limits of automated checks', () => {
  const page = renderToStaticMarkup(<HowItWorks />);
  expect(page).toMatch(/PASS.*checks performed.*REVIEW.*yourself.*FAIL.*fix the file/);
  expect(page).toContain('A pass cannot guarantee acceptance.');
});

const html = renderToStaticMarkup(
  <StaticRouter location="/contact">
    <Contact />
  </StaticRouter>,
);
const privacyHtml = renderToStaticMarkup(
  <StaticRouter location="/privacy">
    <Privacy />
  </StaticRouter>,
);
const aboutHtml = renderToStaticMarkup(
  <StaticRouter location="/about">
    <About />
  </StaticRouter>,
);

describe('Contact page', () => {
  it('identifies the maintainer and gives a monitored address without a response promise', () => {
    for (const page of [html, aboutHtml]) {
      expect(page).toContain('Siva maintains ExamDocs');
      expect(page).toContain('mailto:buildwithai9090@gmail.com');
      expect(page).toContain('support inbox is monitored');
    }
    expect(html).toContain('page or annexure number');
    expect(html).not.toContain('[Support email to be added]');
    expect(html).not.toContain('Write to us');
    expect(html).not.toContain('We read every message');
  });

  it('directs users to official requirements and keeps document privacy guidance', () => {
    expect(html).toContain('official source links on the relevant exam page');
    expect(html).toContain('Do not share your actual photo, signature or certificates');
  });
});

describe('Privacy page', () => {
  it('distinguishes browser drafts, API requests, external links and admin PDF imports', () => {
    expect(privacyHtml).toContain('not sent to our server');
    expect(privacyHtml).toContain('files, answers and checklist confirmations stay in this browser');
    expect(privacyHtml).toContain('Google AdSense');
    expect(privacyHtml).toContain('External sites you choose to visit may use their own cookies.');
    expect(privacyHtml).toContain('may send your search text or the exam you select');
    expect(privacyHtml).toContain('Share options send a pre-written message and the toolkit link');
    expect(privacyHtml).toContain("This tab stores a session token");
    expect(privacyHtml).toContain('sends it with authenticated admin requests');
    expect(privacyHtml).toContain('sends an official notification PDF to our server');
    expect(privacyHtml).toContain('stores extracted details and evidence, not the original PDF');
    expect(privacyHtml).toContain('Temporary upload files and server logs may be handled by the hosting setup');
    expect(privacyHtml).toContain('does not specify how long they are kept');
    expect(privacyHtml).toContain('removed the next time you open My Drafts or that exam page');
  });

  it('does not claim applicant files are never stored or that every document stays in the tab', () => {
    expect(privacyHtml).not.toContain('Your documents are never uploaded to a server');
    expect(privacyHtml).not.toContain('never kept by us');
    expect(privacyHtml).not.toContain('Your documents are not sent to any third party.');
    expect(privacyHtml).not.toContain('Close the tab and your documents are gone.');
  });
});

describe('About page', () => {
  it('scopes browser processing and discloses local draft storage', () => {
    expect(aboutHtml).toContain('Applicant document tools process files in your browser.');
    expect(aboutHtml).toContain('You do not need an applicant account.');
    expect(aboutHtml).toContain('If you save a draft, its files are stored in this browser on this device.');
    expect(aboutHtml).not.toContain('Everything runs in your browser.');
    expect(aboutHtml).not.toContain('your documents are never stored');
  });
});
