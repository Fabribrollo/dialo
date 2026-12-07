import { useEffect, useRef } from 'react';
import './barrido.css';

export const DURACION_ENTRADA = 1100;
export const DURACION_SALIDA = 750;

const quieto = () => typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Barrido entre la landing y el acceso: el violeta crece desde el botón, el logo se arma en el centro
// y, ya en /register o /login, la capa sube y deja ver el formulario.
export default function Barrido({ fase, origen, onTerminar }) {
  const terminar = useRef(onTerminar);
  useEffect(() => { terminar.current = onTerminar; }, [onTerminar]);
  useEffect(() => {
    const id = setTimeout(() => terminar.current?.(), quieto() ? 0 : fase === 'entra' ? DURACION_ENTRADA : DURACION_SALIDA);
    return () => clearTimeout(id);
  }, [fase]);

  const estilo = origen ? { '--ox': `${Math.round(origen.x)}px`, '--oy': `${Math.round(origen.y)}px` } : undefined;
  return (
    <div className={`barrido barrido-${fase}`} style={estilo} aria-hidden="true">
      <svg className="barrido-logo" width="150" height="96" viewBox="0 0 220 140">
        <circle className="barrido-l" cx="80" cy="70" r="60" fill="#131316" />
        <circle className="barrido-r" cx="140" cy="70" r="60" fill="#fff" />
        <path className="barrido-m" d="M110 18.04A60 60 0 0 1 110 121.96A60 60 0 0 1 110 18.04Z" fill="var(--acc)" />
      </svg>
    </div>
  );
}
