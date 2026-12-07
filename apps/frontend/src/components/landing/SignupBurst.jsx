import { useEffect, useRef } from 'react';

const DURACION = 320;

// Al tocar "Crear cuenta": el fondo del acceso aparece detrás y el botón queda en su lugar,
// listo para convertirse en la tarjeta del formulario al llegar a /register.
export default function SignupBurst({ origen, onTerminar }) {
  const { boton } = origen;
  const terminar = useRef(onTerminar);
  useEffect(() => { terminar.current = onTerminar; }, [onTerminar]);

  useEffect(() => {
    const quieto = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const id = setTimeout(() => terminar.current(quieto ? null : boton), quieto ? 0 : DURACION);
    return () => clearTimeout(id);
  }, [boton]);

  return (
    <div className="landing-burst" aria-hidden="true">
      <span className="landing-burst-fondo" />
      <span className="landing-burst-boton" style={{ left: boton.left, top: boton.top, width: boton.width, height: boton.height, borderRadius: boton.radio }} />
    </div>
  );
}
