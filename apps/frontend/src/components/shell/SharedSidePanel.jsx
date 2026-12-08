import { useEffect, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import Dialog from '../ui/Dialog.jsx';
import Button from '../ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import RightPanel from './RightPanel.jsx';
import SharedInChat, { SharedDirectory } from './SharedInChat.jsx';
import VoiceSection from '../calls/VoiceSidePanel.jsx';
import { useCall } from '../../hooks/useCall.js';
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

// Va en el encabezado del canal, junto a la busqueda; en ancho muestra u oculta la barra lateral.
// conversacion = { id, otro }: en los privados solo hace falta en pantallas angostas (en ancho esta en el perfil).
export function SidePanelToggle({ canal, conversacion } = {}) {
  const oculto = useSharedHidden();
  const { usuario } = useAuth() ?? {};
  const [hoja, setHoja] = useState(false), [todo, setTodo] = useState(false);
  // La busqueda usa el mismo lugar del panel: mientras esta abierta, compartido no se ve.
  const [buscando, setBuscando] = useState(false);
  useEffect(() => {
    const sync = (e) => setBuscando(Boolean(e.detail));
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
  // En pantallas angostas no hay panel lateral: lo compartido se abre en un dialogo.
  if (!ancho) {
    if ((!canal && !conversacion) || !usuario) return null;
    const donde = canal ? { idCanal: canal.id } : { idConversacion: conversacion.id, otro: conversacion.otro };
    const cerrar = () => { setHoja(false); setTodo(false); };
    return <>
      <button type="button" className={`lg pr ib ssp-toggle ${hoja ? 'is-open' : ''}`} aria-label="Archivos compartidos" title="Archivos compartidos" aria-haspopup="dialog" onClick={() => setHoja(true)}>
        <Icon name="grilla" size={18} stroke={2} />
      </button>
      <Dialog open={hoja} onClose={cerrar} label={canal ? `Archivos compartidos en ${canal.nombre}` : 'Archivos compartidos'} className="dlg-confirm ssp-sheet">
        <div className="public-profile profile-card-v2 sic-solo">
          {todo
            ? <SharedDirectory {...donde} alIr={cerrar} miId={usuario.id} onVolver={() => setTodo(false)} volverLabel="Volver" />
            : <SharedInChat {...donde} alIr={cerrar} miId={usuario.id} siempre onVerTodo={() => setTodo(true)} />}
        </div>
        <div className="dlg-actions"><Button variant="secundario" size="sm" onClick={cerrar}>Cerrar</Button></div>
      </Dialog>
    </>;
  }
  if (conversacion) return null;
  return <button type="button" className={`lg pr ib ssp-toggle ${visible ? 'is-open' : ''}`} aria-pressed={visible}
    aria-label={visible ? 'Ocultar barra lateral' : 'Mostrar barra lateral'} title={visible ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
    onClick={() => { if (buscando) { setSearchOpen(false); setSharedHidden(false); } else setSharedHidden(!oculto); }}>
    <Icon name="panelLateral" size={18} stroke={2} />
  </button>;
}

// Nombre que usan los privados.
export const SharedToggle = SidePanelToggle;

export default function SharedSidePanel({ canal, miId, directorio, setDirectorio }) {
  const call = useCall();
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
  const voz = !directorio && Boolean(call) && canal.voces?.length > 0;
  const ocultar = <button type="button" className="sic-all ssp-hide" onClick={() => setSharedHidden(true)} aria-label="Ocultar barra lateral" title="Ocultar"><Icon name="chevron" size={16} stroke={2.4} /></button>;
  return <RightPanel label={`Barra lateral de ${canal.nombre}`} className={anim} onAnimationEnd={fin}>
    <div className="public-profile profile-card-v2 sic-solo">
      {directorio && <span className="ssp-float">{ocultar}</span>}
      {voz && <div className="ssp-voice"><VoiceSection canales={canal.voces} base={canal.base} accion={ocultar} /></div>}
      {directorio
        ? <SharedDirectory idCanal={canal.id} miId={miId} onVolver={() => setDirectorio(false)} volverLabel="Volver" />
        : <SharedInChat idCanal={canal.id} miId={miId} siempre onVerTodo={() => setDirectorio(true)} accion={voz ? null : ocultar} />}
    </div>
  </RightPanel>;
}
