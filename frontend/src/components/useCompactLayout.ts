import { useSyncExternalStore } from 'react';

const compactQuery = '(max-width: 767px)';
function watchCompact(update: () => void) {
  const query = window.matchMedia?.(compactQuery);
  query?.addEventListener('change', update);
  return () => query?.removeEventListener('change', update);
}

// Keep static HTML and the first hydration render identical.
export function useCompactLayout() {
  return useSyncExternalStore(watchCompact,
    () => window.matchMedia?.(compactQuery).matches ?? false, () => false);
}
