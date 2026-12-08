import { useCallback, useEffect, useState } from 'react';
import { API_URL } from '../../constants/api.js';
import { api } from '../../services/api.js';
import { useSocket } from '../../hooks/useSocket.js';
import Icon from '../ui/Icon.jsx';
import Segmented from '../ui/Segmented.jsx';
import './sharedInChat.css';

const cuando = (fecha) => {
  const d = new Date(fecha), hoy = new Date(), ayer = new Date();
  ayer.setDate(hoy.getDate() - 1);
  if (d.toDateString() === hoy.toDateString()) return 'hoy';
  if (d.toDateString() === ayer.toDateString()) return 'ayer';
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
};
const esMedio = (m) => /^(image|video)\//.test(m.adjunto.tipo);
const irAlMensaje = (tipo, id, m) => window.dispatchEvent(new CustomEvent('dialo:locate-message', { detail: { tipo, id, mensaje: { id: m.id } } }));
// Si lo compartido esta en un dialogo encima del chat, primero se cierra y despues se va al mensaje.
const ir = (destino, m) => { if (!destino.alIr) return irAlMensaje(destino.tipo, destino.id, m); destino.alIr(); setTimeout(() => irAlMensaje(destino.tipo, destino.id, m), 0); };

function useCompartidos(tipo, id) {
  const socket = useSocket();
  const [estado, setEstado] = useState({ items: null, siguiente: null, cargando: false });
  const cargar = useCallback((antes) => {
    setEstado((e) => ({ ...e, cargando: true }));
    return api.get(`/files/shared/${tipo}/${id}${antes ? `?antes=${antes}` : ''}`)
      .then((r) => setEstado((e) => ({ items: antes ? [...(e.items ?? []), ...(r.items ?? [])] : (r.items ?? []), siguiente: r.siguiente ?? null, cargando: false })))
      .catch(() => setEstado((e) => ({ ...e, items: e.items ?? [], cargando: false })));
  }, [tipo, id]);
  useEffect(() => {
    setEstado({ items: null, siguiente: null, cargando: false });
    cargar();
    const campo = tipo === 'canal' ? 'idCanal' : 'idConversacion', prefijo = tipo === 'canal' ? 'channel-message' : 'message';
    const cambio = (m) => { if ((m?.mensaje ?? m)?.[campo] === id) cargar(); };
    socket?.on(`${prefijo}:new`, cambio);
    socket?.on(`${prefijo}:deleted`, cambio);
    return () => { socket?.off(`${prefijo}:new`, cambio); socket?.off(`${prefijo}:deleted`, cambio); };
  }, [tipo, id, socket, cargar]);
  return { ...estado, mas: () => estado.siguiente && cargar(estado.siguiente) };
}

function Miniatura({ m, destino }) {
  return (
    <button type="button" className="sic-thumb" onClick={() => ir(destino, m)} aria-label={`Ir al mensaje con ${m.adjunto.nombre}`}>
      {m.adjunto.tipo.startsWith('video/')
        ? <><video src={`${API_URL}/files/${m.adjunto.id}`} muted playsInline preload="metadata" /><span className="sic-play" aria-hidden="true"><Icon name="play" size={14} /></span></>
        : <img src={`${API_URL}/files/${m.adjunto.id}`} alt="" loading="lazy" />}
    </button>
  );
}

function Archivo({ m, destino, autor }) {
  const ext = (m.adjunto.nombre.split('.').pop() ?? '').toUpperCase().slice(0, 4);
  return (
    <button type="button" className="sic-file" onClick={() => ir(destino, m)}>
      <span className="sic-file-ic">{m.adjunto.tipo.startsWith('audio/') ? <Icon name="microfono" size={18} /> : ext || 'DOC'}</span>
      <span className="sic-file-text"><b>{m.adjunto.nombre}</b><span>{[autor(m), cuando(m.fechaCreacion)].filter(Boolean).join(' · ')}</span></span>
    </button>
  );
}

export default function SharedInChat({ idConversacion, idCanal, miId, otro, siempre = false, onVerTodo, compact = false, alIr, accion }) {
  const destino = { ...(idCanal ? { tipo: 'canal', id: idCanal } : { tipo: 'conversacion', id: idConversacion }), alIr };
  const { items } = useCompartidos(destino.tipo, destino.id);
  const autor = (m) => (m.idAutor === miId ? 'Vos' : m.autor?.nombreVisible?.split(' ')[0] ?? otro?.nombreVisible?.split(' ')[0] ?? '');
  const titulo = (
    <div className="sic-head">
      {compact ? <>
        <h3 id="sic-titulo" className="sic-title">Compartido</h3>
        {onVerTodo && items?.length > 0 && <button type="button" className={'sic-all' + (compact ? ' sic-all-labeled' : '')}
          onClick={onVerTodo} aria-label="Ver todo lo compartido">
          {compact && <span>Ver todo</span>}<Icon name="flecha" size={16} stroke={2.2} />
        </button>}
      </> : <>
        <span className="sic-name">
          <h3 id="sic-titulo" className="sic-title">{onVerTodo && items?.length > 0
            ? <button type="button" className="sic-ver" onClick={onVerTodo} title="Ver todo lo compartido">Compartido<Icon name="chevron" size={15} stroke={2.4} /></button>
            : 'Compartido'}</h3>
        </span>
        {accion}
      </>}
    </div>
  );
  if (!items?.length) return siempre && items ? (
    <section className={compact ? "public-profile-section sic sic-compact" : "public-profile-section sic"} aria-labelledby="sic-titulo">
      {titulo}
      <p className="sic-empty">Todavía no compartieron archivos</p>
    </section>
  ) : null;
  const medios = items.filter(esMedio).slice(0, compact ? 3 : 6);
  const archivos = items.filter((m) => !esMedio(m)).slice(0, compact ? (medios.length ? 1 : 2) : 5);
  return (
    <section className={compact ? "public-profile-section sic sic-compact" : "public-profile-section sic"} aria-labelledby="sic-titulo">
      {titulo}
      {medios.length > 0 && <div className="sic-grid">{medios.map((m) => <Miniatura key={m.id} m={m} destino={destino} />)}</div>}
      {archivos.map((m) => <Archivo key={m.id} m={m} destino={destino} autor={autor} />)}
    </section>
  );
}

export function SharedDirectory({ idConversacion, idCanal, miId, otro, onVolver, volverLabel = 'Volver al perfil', alIr }) {
  const destino = { ...(idCanal ? { tipo: 'canal', id: idCanal } : { tipo: 'conversacion', id: idConversacion }), alIr };
  const { items, siguiente, cargando, mas } = useCompartidos(destino.tipo, destino.id);
  const [vista, setVista] = useState('medios');
  const autor = (m) => (m.idAutor === miId ? 'Vos' : m.autor?.nombreVisible?.split(' ')[0] ?? otro?.nombreVisible?.split(' ')[0] ?? '');
  const lista = (items ?? []).filter((m) => (vista === 'medios') === esMedio(m));
  return (
    <section className="sic-dir" aria-labelledby="sic-dir-titulo">
      <header className="sic-dir-head">
        <button type="button" className="ib" onClick={onVolver} aria-label={volverLabel}><Icon name="atras" size={18} stroke={2.2} /></button>
        <h2 id="sic-dir-titulo" className="dsp">Compartido</h2>
      </header>
      <Segmented label="Tipo de archivo" value={vista} onChange={setVista} options={[{ value: 'medios', label: 'Fotos y videos' }, { value: 'archivos', label: 'Archivos' }]} />
      <div className="sic-dir-body">
        {items === null ? <p className="sic-empty">Cargando…</p>
          : !lista.length ? <p className="sic-empty">{vista === 'medios' ? 'No hay fotos ni videos' : 'No hay archivos'}</p>
          : vista === 'medios'
            ? <div className="sic-grid">{lista.map((m) => <Miniatura key={m.id} m={m} destino={destino} />)}</div>
            : <div className="sic-dir-list">{lista.map((m) => <Archivo key={m.id} m={m} destino={destino} autor={autor} />)}</div>}
        {siguiente && <button type="button" className="btn sic-more" disabled={cargando} onClick={mas}>Cargar más</button>}
      </div>
    </section>
  );
}
