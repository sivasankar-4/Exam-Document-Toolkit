import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { About, Contact, Privacy } from './StaticPages';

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
  it('states that no support email is listed without promising email support', () => {
    expect(html).toContain('No support email address is listed here.');
    expect(html).not.toContain('[Support email to be added]');
    expect(html).not.toContain('Write to us');
    expect(html).not.toContain('We read every message');
    expect(html).not.toContain('mailto:');
  });

  it('directs users to official requirements and keeps document privacy guidance', () => {
    expect(html).toContain('official source links on the relevant exam page');
    expect(html).toContain('Do not share your actual photo, signature or certificates');
  });
});

describe('Privacy page', () => {
  it('distinguishes browser drafts, API requests, external links and admin PDF imports', () => {
    expect(privacyHtml).toContain('not sent to the configured server');
    expect(privacyHtml).toContain('files and your checklist confirmations are saved in this browser');
    expect(privacyHtml).toContain('The app does not set tracking cookies.');
    expect(privacyHtml).toContain('External sites you choose to visit may use their own cookies.');
    expect(privacyHtml).toContain('Public requests can include the exam search text or exam IDs');
    expect(privacyHtml).toContain('Share options send a pre-written message and the toolkit link');
    expect(privacyHtml).toContain("Admin sign-in details are kept in this browser tab&#x27;s session storage");
    expect(privacyHtml).toContain('sent to the configured server with admin requests');
    expect(privacyHtml).toContain('sends an official notification PDF to the configured server');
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
