import { useEffect, useRef } from 'react';

const DURACION = 900;

// Al tocar "Crear cuenta": el botón se expande hasta cubrir la pantalla y el registro aparece sobre el mismo fondo.
export default function SignupBurst({ origen, onTerminar }) {
  const { ancho, alto, boton } = origen;
  const terminar = useRef(onTerminar);
  useEffect(() => { terminar.current = onTerminar; }, [onTerminar]);

  useEffect(() => {
    const quieto = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const id = setTimeout(() => terminar.current(), quieto ? 0 : DURACION);
    return () => clearTimeout(id);
  }, []);

  const recorte = {
    '--ml': `${Math.round(boton.left)}px`,
    '--mt': `${Math.round(boton.top)}px`,
    '--mr': `${Math.round(ancho - boton.left - boton.width)}px`,
    '--mb': `${Math.round(alto - boton.top - boton.height)}px`,
  };

  return (
    <div className="landing-burst" aria-hidden="true">
      <span className="landing-burst-fondo" style={recorte} />
    </div>
  );
}
