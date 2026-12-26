import { EXAM_PROFILE_META } from './modelB/profileMeta';
import { EXAM_CATEGORIES, examCategoryPath } from './pages/ExamDirectory';

export const origin = 'https://www.examdocs.app';
export const pages = new Map(Object.entries({
  '/': 'Prepare photos, signatures and PDFs for supported exams. Check files on your device before applying.',
  '/exams': 'Browse supported examinations by category and open the document checklist for your application.',
  '/tools': 'Choose a browser tool to resize a scan, check file limits or assemble a PDF without selecting an exam.',
  '/tools/photo': 'Resize a passport photo to pixel and KB limits, then compare the encoded image with the requested dimensions.',
  '/tools/signature': 'Prepare a signature scan without cutting off pen strokes. Set file limits, resize and inspect the result.',
  '/tools/thumb': 'Resize a thumb impression scan and check its dimensions and file size before uploading it to the exam portal.',
  '/tools/declaration': 'Prepare a handwritten declaration image and check the scan size while keeping the full text visible.',
  '/tools/pdf': 'Check PDF size and page count, assemble images in order, merge, extract, rotate or try compression.',
  '/tools/custom': 'Set custom image dimensions, file format and size limits from your own application instructions.',
  '/how-it-works': 'Learn how to interpret PASS, FAIL and REVIEW and which checks still need your attention before submission.',
  '/about': 'Learn who ExamDocs serves, how checklist guidance is assembled and where official exam instructions take priority.',
  '/contact': 'Report incorrect exam requirements with the notice, page and document name while keeping personal files private.',
  '/privacy': 'Understand how ExamDocs handles local processing, optional browser drafts, storage and deletion.',
  '/terms': 'Read the terms for using ExamDocs and your responsibility to confirm requirements with the exam authority.',
}));
for (const entry of EXAM_PROFILE_META) {
  pages.set('/exams/' + entry.slug, 'Prepare ' + entry.examName + ' documents using ' + entry.sourceDescription + '. Check uploads and conditional requirements.');
}
for (const category of EXAM_CATEGORIES) {
  const path = examCategoryPath(category.slug);
  const exams = EXAM_PROFILE_META.filter(e => e.categoryPath === path);
  if (exams.length) pages.set(path, 'Find ' + category.label + ' document checklists including ' + exams[0].examName + '. Compare the required files with the linked notices.');
}

export function metadata(pathname: string, titleForPath: (path: string) => string) {
  const path = pathname.replace(/\/+$/, '').replace(/^(\/exams\/[\w-]+)\/(requirements|prepare)$/, '$1') || '/';
  const title = titleForPath(path);
  const description = pages.get(path);
  return { title, description, canonical: description ? origin + path : undefined };
}

export function syncMetadata(path: string, titleForPath: (path: string) => string) {
  const { title, description, canonical } = metadata(path, titleForPath);
  document.title = title;
  function set(tag: 'meta' | 'link', key: string, id: string, value?: string) {
    const current = document.head.querySelector(tag + '[' + key + '="' + id + '"]');
    if (!value) return current?.remove();
    const node = current ?? document.createElement(tag);
    node.setAttribute(key, id);
    node.setAttribute(tag === 'meta' ? 'content' : 'href', value);
    if (!current) document.head.append(node);
  }
  set('link', 'rel', 'canonical', canonical);
  set('meta', 'name', 'robots', canonical ? undefined : 'noindex');
  set('meta', 'name', 'description', description);
  set('meta', 'property', 'og:url', canonical);
  for (const [key, prefix] of [['property', 'og:'], ['name', 'twitter:']]) {
    set('meta', key, prefix + 'title', title);
    set('meta', key, prefix + 'description', description);
  }
}
