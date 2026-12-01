import { useCallback, useSyncExternalStore } from 'react';

let actual = null;
const oyentes = new Set();
const avisar = () => oyentes.forEach((fn) => fn());
const suscribir = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };

export function useCallBarSlot() {
  return useSyncExternalStore(suscribir, () => actual, () => null);
}

export default function CallBarSlot() {
  const ref = useCallback((el) => {
    if (el) { actual = el; avisar(); }
    else if (actual && !actual.isConnected) { actual = null; avisar(); }
  }, []);
  return <div ref={ref} className="call-bar-slot" />;
}
