import { api } from './api.js';

const CLAVE = 'dialo:presentacion-clave';

export function saveKeyFromUrl() {
  const url = new URL(window.location.href);
  const clave = url.searchParams.get('clave');
  if (!clave) return;
  localStorage.setItem(CLAVE, clave);
  url.searchParams.delete('clave');
  window.history.replaceState(null, '', url);
}

function body(mensaje) {
  return { mensaje, clave: localStorage.getItem(CLAVE) ?? undefined };
}

export function compareWithDecisions(mensaje) {
  return api.post('/presentacion/decisions', body(mensaje));
}

export function compareWithResponses(mensaje) {
  return api.post('/presentacion/responses', body(mensaje));
}
