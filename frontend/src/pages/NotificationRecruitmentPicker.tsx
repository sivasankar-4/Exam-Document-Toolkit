import { useEffect, useState } from 'react';
import { adminFetch } from '../api/client';
import type { Examination, Recruitment } from '../types';

export default function NotificationRecruitmentPicker({
  value, examName, onChange,
}: { value: string; examName?: string; onChange: (value: string) => void }) {
  const [exams, setExams] = useState<Examination[]>([]);
  const [examId, setExamId] = useState('');
  const [recruitments, setRecruitments] = useState<Recruitment[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [loadingExams, setLoadingExams] = useState(true);
  const [loadingRecruitments, setLoadingRecruitments] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void adminFetch<Examination[]>('/admin/examinations').then((rows) => {
      if (!cancelled) setExams(rows);
    }).catch(() => {
      if (!cancelled) setProblem('Examinations could not be loaded. You can enter a known recruitment ID.');
    }).finally(() => { if (!cancelled) setLoadingExams(false); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const name = examName?.trim().toLowerCase();
    if (!name) return;
    const matches = exams.filter((exam) => exam.name.trim().toLowerCase() === name);
    if (matches.length === 1) setExamId(String(matches[0].id));
  }, [examName, exams]);

  useEffect(() => {
    let cancelled = false;
    setRecruitments([]);
    if (!examId) {
      setLoadingRecruitments(false);
      return;
    }
    setProblem(null);
    setLoadingRecruitments(true);
    void adminFetch<Recruitment[]>(`/admin/examinations/${examId}/recruitments`).then((rows) => {
      if (!cancelled) setRecruitments(rows);
    }).catch(() => {
      if (!cancelled) setProblem('Recruitments could not be loaded. You can enter a known recruitment ID.');
    }).finally(() => { if (!cancelled) setLoadingRecruitments(false); });
    return () => { cancelled = true; };
  }, [examId]);

  return (
    <>
      <div>
        <label className="label" htmlFor="notif-examination">Examination in Toolkit</label>
        <select id="notif-examination" value={examId} className="input" disabled={loadingExams}
          onChange={(e) => { setExamId(e.target.value); onChange(''); }}>
          <option value="">{loadingExams ? 'Loading examinations.' : 'Select an examination'}</option>
          {exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.name} ({exam.authorityName})</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="notif-recruitment">Recruitment</label>
        {examId && !problem ? (
          <select id="notif-recruitment" value={value} className="input" disabled={loadingRecruitments}
            required onChange={(e) => onChange(e.target.value)}>
            <option value="">{loadingRecruitments ? 'Loading recruitments.' : 'Select the matching recruitment'}</option>
            {value && !recruitments.some((r) => String(r.id) === value) && (
              <option value={value}>Existing recruitment #{value}; check that it matches</option>
            )}
            {recruitments.map((r) => <option key={r.id} value={r.id}>{r.name} (#{r.id})</option>)}
          </select>
        ) : (
          <input id="notif-recruitment" value={value} onChange={(e) => onChange(e.target.value)}
            className="input" required inputMode="numeric" pattern="[1-9][0-9]*" placeholder="Enter existing recruitment ID" />
        )}
        {!loadingRecruitments && !problem && examId && recruitments.length === 0 && (
          <p className="mt-1 text-sm text-secondary">Create the recruitment in the Recruitments section first.</p>
        )}
        {problem && <p className="mt-1 text-sm text-secondary" role="alert">{problem}</p>}
      </div>
    </>
  );
}
