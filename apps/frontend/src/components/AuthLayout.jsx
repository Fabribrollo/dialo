import { useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Logo } from './shell/BootScreen.jsx';
import Icon from './ui/Icon.jsx';
import Barrido from './landing/Barrido.jsx';
import './auth.css';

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
  const [barrido, setBarrido] = useState(() => Boolean(state?.barrido));
  const lado = LADOS[pathname];
  const [interior, alto] = useAltoAnimado();
  const conDestino = state?.from ? { from: state.from } : undefined;

  return (
    <div className={`auth-stage${barrido ? ' tras-barrido' : ''}`}>
      <span className="auth-stage-glow uno" aria-hidden="true" />
      <span className="auth-stage-glow dos" aria-hidden="true" />
      <span className="auth-stage-glow tres" aria-hidden="true" />
      <Link to="/inicio" className="btn sm lg pr auth-stage-volver"><Icon name="chevron" size={16} stroke={2.2} />Volver</Link>
      <main className="win auth-stage-card" style={alto ? { height: alto } : undefined}>
        <div className="auth-stage-in" ref={interior}>
          <span className="auth-stage-logo"><Logo /><span className="dsp">dialo</span></span>
          {lado && (
            <nav className={`auth-switch lg nr lado-${lado}`} aria-label="Acceso">
              <span className="auth-switch-thumb" aria-hidden="true" />
              <Link to="/login" replace state={conDestino} aria-current={lado === 'entrar' ? 'page' : undefined}>Entrar</Link>
              <Link to="/register" replace state={conDestino} aria-current={lado === 'crear' ? 'page' : undefined}>Crear cuenta</Link>
            </nav>
          )}
          <div key={pathname} className={`auth-swap${lado ? ` desde-${lado}` : ''}`}><Outlet /></div>
        </div>
      </main>
      {barrido && <Barrido fase="sale" onTerminar={() => setBarrido(false)} />}
    </div>
  );
}
