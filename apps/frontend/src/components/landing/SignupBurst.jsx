import { useEffect, useRef } from 'react';

const DURACION = 820;
const CURVA = 'cubic-bezier(.65, 0, .2, 1)';

// Dónde va a quedar la tarjeta del registro (mismas medidas que .auth-stage-card en auth.css).
// Si el alto real difiere un poco, el acceso lo corrige al llegar.
function lugarDeLaTarjeta() {
  const vw = window.innerWidth; const vh = window.innerHeight;
  const angosta = vw <= 760;
  const ancho = angosta ? vw - 72 + 40 : Math.min(392, vw - 72) + 64;
  const alto = angosta ? 520 : 554;
  return { left: (vw - ancho) / 2, top: angosta ? 72 : Math.max(72, vh / 2 - 330), width: ancho, height: alto, radio: angosta ? '30px' : '36px', tarjeta: true };
}

// Al tocar "Crear cuenta": a la vez, el fondo del acceso se abre desde el botón y el botón se estira
// hasta ser la tarjeta del formulario. Al terminar, /register muestra la tarjeta real en ese lugar.
export default function SignupBurst({ origen, onTerminar }) {
  const { boton } = origen;
  const terminar = useRef(onTerminar);
  const vidrio = useRef(null);
  useEffect(() => { terminar.current = onTerminar; }, [onTerminar]);

  useEffect(() => {
    const quieto = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = vidrio.current;
    if (quieto || !el || typeof el.animate !== 'function') { terminar.current(null); return undefined; }
    const destino = lugarDeLaTarjeta();
    const px = (n) => `${n}px`;
    const anim = el.animate([
      { left: px(boton.left), top: px(boton.top), width: px(boton.width), height: px(boton.height), borderRadius: boton.radio },
      { left: px(destino.left), top: px(destino.top), width: px(destino.width), height: px(destino.height), borderRadius: destino.radio },
    ], { duration: DURACION, easing: CURVA, fill: 'forwards' });
    el.firstChild?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DURACION * 0.7, easing: 'ease-out', fill: 'forwards' });
    let listo = false;
    const ir = () => { if (!listo) { listo = true; terminar.current(destino); } };
    anim.onfinish = ir;
    const reserva = setTimeout(ir, DURACION + 400);
    return () => { clearTimeout(reserva); anim.cancel(); };
  }, [boton]);

  const recorte = {
    '--ml': `${Math.round(boton.left)}px`,
    '--mt': `${Math.round(boton.top)}px`,
    '--mr': `${Math.round(window.innerWidth - boton.left - boton.width)}px`,
    '--mb': `${Math.round(window.innerHeight - boton.top - boton.height)}px`,
  };

  return (
    <div className="landing-burst" aria-hidden="true">
      <span className="landing-burst-fondo" style={recorte} />
      <span className="landing-burst-tarjeta" ref={vidrio} style={{ left: boton.left, top: boton.top, width: boton.width, height: boton.height, borderRadius: boton.radio }}><i /></span>
    </div>
  );
}
