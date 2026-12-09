import { useCallback, useRef, useSyncExternalStore } from 'react';

let actual = null;
const oyentes = new Set();
const avisar = () => oyentes.forEach((fn) => fn());
const suscribir = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };

export function useCallBarSlot() {
  return useSyncExternalStore(suscribir, () => actual, () => null);
}

export default function CallBarSlot() {
  const propio = useRef(null);
  const ref = useCallback((el) => {
    if (el) { propio.current = el; actual = el; avisar(); return; }
    if (actual === propio.current) { actual = null; avisar(); }
    propio.current = null;
  }, []);
  return <div ref={ref} className="call-bar-slot" />;
}
