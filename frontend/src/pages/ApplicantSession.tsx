import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import type { ActiveProfile } from '../modelB/api';
import type { MachineResults } from '../modelB/policy';

export const applicantJourneyEnabled = () => import.meta.env.VITE_MODEL_B_PUBLIC_ENABLED === 'true';

export type ApplicantSession = {
  profile: ActiveProfile;
  answers: Record<string, boolean | string>;
  files: Record<string, File>;
  validations: Record<string, MachineResults>;
  confirmations: Record<string, boolean>;
};

type SessionStore = {
  sessions: Readonly<Record<string, ApplicantSession>>;
  read: (profileId: string) => ApplicantSession | undefined;
  update: (profileId: string, change: (current: ApplicantSession | undefined) => ApplicantSession) => void;
};

const Context = createContext<SessionStore | null>(null);

/** Holds only in tab memory. No browser storage, URL parameters, or API receives applicant files. */
export function ApplicantSessionProvider({ children }: { children: ReactNode }) {
  const [sessions, setSessions] = useState<Record<string, ApplicantSession>>({});
  const latest = useRef(sessions);
  function update(profileId: string, change: (current: ApplicantSession | undefined) => ApplicantSession) {
    const current = latest.current[profileId];
    const next = change(current);
    if (current === next) return;
    latest.current = { ...latest.current, [profileId]: next };
    setSessions(latest.current);
  }
  return <Context.Provider value={{ sessions, update, read: (id) => latest.current[id] }}>{children}</Context.Provider>;
}

export function useApplicantSessions() {
  const context = useContext(Context);
  if (!context) throw new Error('Applicant session provider is missing');
  return context;
}

export function copyApplicantRecord<T>(record?: Record<string, T>): Record<string, T> {
  return Object.assign(Object.create(null) as Record<string, T>, record);
}

export function newApplicantSession(profile: ActiveProfile): ApplicantSession {
  return { profile, answers: copyApplicantRecord(), files: copyApplicantRecord(), validations: copyApplicantRecord(), confirmations: copyApplicantRecord() };
}

export function adoptChecklist(current: ApplicantSession, profile: ActiveProfile): ApplicantSession {
  const answers = copyApplicantRecord<boolean | string>();
  const conditions = (candidate: ActiveProfile, key: string) => candidate.rules
    .filter((rule) => rule.condition?.questionKey === key)
    .map((rule) => JSON.stringify(rule.condition))
    .sort().join(',');
  for (const [key, value] of Object.entries(current.answers)) {
    const next = conditions(profile, key);
    if (next && conditions(current.profile, key) === next) answers[key] = value;
  }
  return { ...newApplicantSession(profile), files: current.files, answers };
}
