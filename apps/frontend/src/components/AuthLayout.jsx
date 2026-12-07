import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Logo } from './shell/BootScreen.jsx';
import Icon from './ui/Icon.jsx';
import { armarIconos } from './landing/burstLayout.js';
import './landing/glassIcons.css';
import './auth.css';

function medida() {
  return typeof window === 'undefined' ? { w: 1440, h: 900 } : { w: window.innerWidth, h: window.innerHeight };
}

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

export default function AuthLayout() {
  const { pathname, state } = useLocation();
  // Si se llega desde la landing, los íconos ya están en su lugar; si no, salen desde el centro.
  const [llegada] = useState(() => Boolean(state?.desdeInicio));
  const [{ w, h }, setMedida] = useState(medida);
  useEffect(() => {
    const alCambiar = () => setMedida(medida());
    window.addEventListener('resize', alCambiar);
    return () => window.removeEventListener('resize', alCambiar);
  }, []);
  const iconos = useMemo(() => armarIconos(w, h), [w, h]);
  const [guiado, setGuiado] = useState(false);
  const lado = LADOS[pathname];
  const [interior, alto] = useAltoAnimado();
  const conDestino = state?.from ? { from: state.from } : undefined;

  return (
    <div className={`auth-stage${llegada ? ' desde-inicio' : ''}${guiado ? ' guiado' : ''}`}>
      <span className="auth-stage-glow uno" aria-hidden="true" />
      <div className="auth-stage-iconos" aria-hidden="true">
        {iconos.map((ic) => (
          <span key={ic.id} className="landing-burst-icono auth-stage-icono" style={ic.estilo}>
            <span className="glass-bob" style={llegada ? { animationDelay: `calc(${ic.estilo['--fdl']} - 1.25s)` } : undefined}>
              <span className={`landing-gi${ic.redondo ? ' redondo' : ''}${ic.tenido ? ' tenido' : ''}`} style={{ '--sz': `${ic.tam}px` }}>
                <Icon name={ic.tipo} size={Math.round(ic.tam * 0.46)} stroke={2.1} />
              </span>
            </span>
          </span>
        ))}
      </div>
      <Link to="/inicio" className="btn sm lg pr auth-stage-volver"><Icon name="chevron" size={16} stroke={2.2} />Volver</Link>
      <main className="win auth-stage-card" style={alto ? { height: alto } : undefined}>
        <div className="auth-stage-in" ref={interior}>
          <span className="auth-stage-logo"><Logo /><span className="dsp">dialo</span></span>
          {lado && !guiado && (
            <nav className={`auth-switch lg nr lado-${lado}`} aria-label="Acceso">
              <span className="auth-switch-thumb" aria-hidden="true" />
              <Link to="/login" replace state={conDestino} aria-current={lado === 'entrar' ? 'page' : undefined}>Iniciar sesión</Link>
              <Link to="/register" replace state={conDestino} aria-current={lado === 'crear' ? 'page' : undefined}>Crear cuenta</Link>
            </nav>
          )}
          <div key={pathname} className={`auth-swap${lado ? ` desde-${lado}` : ''}`}><Outlet context={{ setGuiado }} /></div>
        </div>
      </main>
    </div>
  );
}
