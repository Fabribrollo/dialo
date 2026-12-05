import { useEffect, useRef } from 'react';

const SITIO = 'dialo';
const entradas = new Map();
let contador = 0;

function aplicar() {
  let mejor = null;
  for (const e of entradas.values()) {
    if (e.texto && (!mejor || e.nivel > mejor.nivel || (e.nivel === mejor.nivel && e.orden > mejor.orden))) mejor = e;
  }
  document.title = mejor ? `${mejor.texto} · ${SITIO}` : SITIO;
}

export function usePageTitle(texto, nivel = 0) {
  const id = useRef(0);
  if (!id.current) id.current = ++contador;
  useEffect(() => {
    const clave = id.current;
    entradas.set(clave, { texto, nivel, orden: clave });
    aplicar();
    return () => { entradas.delete(clave); aplicar(); };
  }, [texto, nivel]);
}
