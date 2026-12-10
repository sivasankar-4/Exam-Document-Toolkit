import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ValidationReport } from '../validation/validate';

export interface PreparedFile {
  specKey: string;
  fileName: string;
  blob: Blob;
  report: ValidationReport;
}

interface ToolkitState {
  prepared: Record<string, PreparedFile>;
  setPrepared: (file: PreparedFile) => void;
  removePrepared: (specKey: string) => void;
  clearAll: () => void;
}

const ToolkitContext = createContext<ToolkitState | null>(null);

/**
 * In-progress files here live only in browser memory; they are not uploaded
 * or written to localStorage. Exam pages can separately save a user-requested
 * draft in IndexedDB. Without a saved draft, closing the tab clears these files.
 */
export function ToolkitProvider({ children }: { children: ReactNode }) {
  const [prepared, setPreparedMap] = useState<Record<string, PreparedFile>>({});

  const setPrepared = useCallback((file: PreparedFile) => {
    setPreparedMap((prev) => ({ ...prev, [file.specKey]: file }));
  }, []);

  const removePrepared = useCallback((specKey: string) => {
    setPreparedMap((prev) => {
      const next = { ...prev };
      delete next[specKey];
      return next;
    });
  }, []);

  const clearAll = useCallback(() => setPreparedMap({}), []);

  const value = useMemo(
    () => ({ prepared, setPrepared, removePrepared, clearAll }),
    [prepared, setPrepared, removePrepared, clearAll],
  );

  return <ToolkitContext.Provider value={value}>{children}</ToolkitContext.Provider>;
}

export function useToolkit(): ToolkitState {
  const ctx = useContext(ToolkitContext);
  if (!ctx) throw new Error('useToolkit must be used inside ToolkitProvider');
  return ctx;
}
