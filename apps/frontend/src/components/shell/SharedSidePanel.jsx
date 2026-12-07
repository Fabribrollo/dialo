import { useEffect, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import RightPanel from './RightPanel.jsx';
import SharedInChat, { SharedDirectory } from './SharedInChat.jsx';
import { setSearchOpen } from '../chat/ChatSearch.jsx';
import './sharedSidePanel.css';

// Se recuerda entre canales y recargas; el panel y el boton del encabezado comparten el estado.
const KEY = 'dialo:compartido-oculto';
const EVENTO = 'dialo:compartido-oculto';
const leer = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const sinMovimiento = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const ANCHO = 1366;

export function setSharedHidden(v) {
  try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* sin almacenamiento */ }
  window.dispatchEvent(new CustomEvent(EVENTO, { detail: v }));
}

function useSharedHidden() {
  const [oculto, setOculto] = useState(leer);
  useEffect(() => {
    const sync = (e) => setOculto(e.detail);
    window.addEventListener(EVENTO, sync);
    return () => window.removeEventListener(EVENTO, sync);
  }, []);
  return oculto;
}

// Va en el encabezado del canal, junto a la busqueda; solo hace falta donde el panel existe.
export function SharedToggle() {
  const oculto = useSharedHidden();
  // La busqueda usa el mismo lugar del panel: mientras esta abierta, compartido no se ve.
  const [buscando, setBuscando] = useState(false);
  useEffect(() => {
    // Abrir la busqueda cierra compartido: queda uno solo abierto.
    const sync = (e) => { setBuscando(Boolean(e.detail)); if (e.detail) setSharedHidden(true); };
    window.addEventListener('dialo:search-toggle', sync);
    return () => window.removeEventListener('dialo:search-toggle', sync);
  }, []);
  const visible = !oculto && !buscando;
  const [ancho, setAncho] = useState(() => window.innerWidth >= ANCHO);
  useEffect(() => {
    const medir = () => setAncho(window.innerWidth >= ANCHO);
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);
  if (!ancho) return null;
  return <button type="button" className={`lg pr ib ssp-toggle ${visible ? 'is-open' : ''}`} aria-pressed={visible}
    aria-label={visible ? 'Ocultar panel de compartido' : 'Mostrar panel de compartido'} title={visible ? 'Ocultar compartido' : 'Mostrar compartido'}
    onClick={() => { if (buscando) { setSearchOpen(false); setSharedHidden(false); } else setSharedHidden(!oculto); }}>
    <Icon name="grilla" size={18} stroke={2} />
  </button>;
}

export default function SharedSidePanel({ canal, miId, directorio, setDirectorio }) {
  const oculto = useSharedHidden();
  const [visible, setVisible] = useState(!oculto);
  const [anim, setAnim] = useState('');

  // Al ocultar se espera a que termine de deslizarse; al mostrar entra desde la derecha.
  useEffect(() => {
    if (oculto && visible) { if (sinMovimiento()) setVisible(false); else setAnim('ssp-out'); }
    if (!oculto && !visible) { setVisible(true); setAnim(sinMovimiento() ? '' : 'ssp-in'); }
    if (!oculto && visible && anim === 'ssp-out') setAnim('ssp-in');
  }, [oculto, visible, anim]);
  const fin = (e) => {
    if (e.target !== e.currentTarget) return;
    if (anim === 'ssp-out') setVisible(false);
    setAnim('');
  };

  if (!visible) return null;
  return <RightPanel label={`Compartido en ${canal.nombre}`} className={anim} onAnimationEnd={fin}>
    <div className="public-profile profile-card-v2 sic-solo">
      <button type="button" className="profile-close ssp-hide" onClick={() => setSharedHidden(true)} aria-label="Ocultar panel de compartido" title="Ocultar">
        <Icon name="chevron" size={16} stroke={2.4} />
      </button>
      {directorio
        ? <SharedDirectory idCanal={canal.id} miId={miId} onVolver={() => setDirectorio(false)} volverLabel="Volver" />
        : <SharedInChat idCanal={canal.id} miId={miId} siempre onVerTodo={() => setDirectorio(true)} />}
    </div>
  </RightPanel>;
}
