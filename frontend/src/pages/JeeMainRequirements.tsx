import ExamProfilePage from './ExamProfilePage';
import { profileEntryForSlug } from '../modelB/profiles';

/**
 * JEE Main's combined one-page flow lives in ExamProfilePage, driven by the
 * profile registry (modelB/profiles.ts). This module only keeps the historic
 * path constants; the canonical URL is now /exams/jee-main, and the two
 * historic URLs below render the same combined page.
 */
export const JEE_MAIN_PATH = '/exams/jee-main';
export const JEE_MAIN_REQUIREMENTS_PATH = '/exams/jee-main/requirements';
export const JEE_MAIN_PREPARE_PATH = '/exams/jee-main/prepare';

export default function JeeMainCombinedPage() {
  const entry = profileEntryForSlug('jee-main');
  if (!entry) return null;
  return <ExamProfilePage entry={entry} />;
}
