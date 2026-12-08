import { Suspense, useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Logo } from './shell/BootScreen.jsx';
import { ScreenSkeleton } from './ui/Skeleton.jsx';
import Icon from './ui/Icon.jsx';
import './auth.css';
import '../styles/mobileExperience.css';

const LADOS = { '/login': 'entrar', '/register': 'crear' };

// La tarjeta acompaña el alto de lo que muestra, así pasar de Entrar a Crear cuenta (o al segundo paso)
// se ve como un solo vidrio que cambia de forma.
function useAltoAnimado() {
  const interior = useRef(null);
  const [alto, setAlto] = useState(null);
  useLayoutEffect(() => {
    const el = interior.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setAlto(Math.ceil(e.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [interior, alto];
}

const MORFO = 720;
const CURVA = 'cubic-bezier(.65, 0, .2, 1)';

// Desde la landing, el botón "Crear cuenta" se estira hasta ser la tarjeta: un vidrio que copia
// la posición del botón y crece hasta el lugar de la tarjeta real; recién ahí aparece el contenido.
function useMorfo(tarjeta, boton) {
  const fantasma = useRef(null);
  const [fase, setFase] = useState(boton ? 'creciendo' : null);
  useLayoutEffect(() => {
    const card = tarjeta.current; const vidrio = fantasma.current;
    if (!boton || !card || !vidrio || typeof vidrio.animate !== 'function' || window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) { setFase(null); return undefined; }
    const destino = card.getBoundingClientRect();
    const radioFinal = getComputedStyle(card).borderRadius;
    const desde = { left: `${boton.left}px`, top: `${boton.top}px`, width: `${boton.width}px`, height: `${boton.height}px`, borderRadius: boton.radio || '999px' };
    const hasta = { left: `${destino.left}px`, top: `${destino.top}px`, width: `${destino.width}px`, height: `${destino.height}px`, borderRadius: radioFinal };
    // Desde la landing la tarjeta ya llega formada: solo se corrige la diferencia con su medida real.
    const duracion = boton.tarjeta ? 240 : MORFO;
    const anim = vidrio.animate([desde, hasta], { duration: duracion, easing: CURVA, fill: 'forwards' });
    if (boton.tarjeta) { if (vidrio.firstChild) vidrio.firstChild.style.opacity = '0'; }
    else vidrio.firstChild?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MORFO * 0.6, easing: 'ease-out', fill: 'forwards' });
    anim.onfinish = () => setFase('listo');
    // Si la pestaña está en segundo plano la animación no avanza: el formulario aparece igual.
    const reserva = setTimeout(() => setFase('listo'), duracion + 400);
    return () => { clearTimeout(reserva); anim.cancel(); };
  }, [tarjeta, boton]);
  return [fantasma, fase];
}

export default function AuthLayout() {
  const { pathname, state } = useLocation();
  // Si se llega desde la landing, el fondo ya está y la tarjeta entra sin esperar.
  const [llegada] = useState(() => Boolean(state?.desdeInicio));
  const [guiado, setGuiado] = useState(false);
  const lado = LADOS[pathname];
  const [interior, alto] = useAltoAnimado();
  const conDestino = state?.from ? { from: state.from } : undefined;
  const tarjeta = useRef(null);
  const [boton] = useState(() => (state?.desdeInicio && state?.boton) || null);
  const [fantasma, fase] = useMorfo(tarjeta, boton);

  return (
    <div className={`auth-stage${llegada ? ' desde-inicio' : ''}${guiado ? ' guiado' : ''}${fase ? ` morfo-${fase}` : ''}`}>
      <span className="auth-stage-glow uno" aria-hidden="true" />
      <Link to="/inicio" className="btn sm lg pr auth-stage-volver"><Icon name="chevron" size={16} stroke={2.2} />Volver</Link>
      {fase === 'creciendo' && <span className="win auth-fantasma" ref={fantasma} aria-hidden="true"><i /></span>}
      <main className="win auth-stage-card" ref={tarjeta} style={alto ? { height: alto } : undefined}>
        <div className="auth-stage-in" ref={interior}>
          <span className="auth-stage-logo"><Logo /><span className="dsp">dialo</span></span>
          {lado && !guiado && (
            <nav className={`auth-switch lg nr lado-${lado}`} aria-label="Acceso">
              <span className="auth-switch-thumb" aria-hidden="true" />
              <Link to="/login" replace state={conDestino} aria-current={lado === 'entrar' ? 'page' : undefined}>Iniciar sesión</Link>
              <Link to="/register" replace state={conDestino} aria-current={lado === 'crear' ? 'page' : undefined}>Crear cuenta</Link>
            </nav>
          )}
          <div key={pathname} className={`auth-swap${lado ? ` desde-${lado}` : ''}`}><Suspense fallback={<ScreenSkeleton kind="form" label="Cargando formulario…" />}>
            <Outlet context={{ setGuiado }} />
          </Suspense></div>
        </div>
      </main>
    </div>
  );
}
