import { useSyncExternalStore } from 'react';

const query = '(max-width: 767px), (max-width: 1023px) and (max-height: 550px)';
const media = () => window.matchMedia?.(query);
const matches = () => media()?.matches ?? false;

function subscribe(notify) {
  const viewport = media();
  viewport?.addEventListener?.('change', notify);
  return () => viewport?.removeEventListener?.('change', notify);
}

export function useMobileLayout() {
  return useSyncExternalStore(subscribe, matches, () => false);
}
