import { useEffect, useState } from 'react';
import { API_URL } from '../../constants/api.js';
import { api } from '../../services/api.js';
import { useSocket } from '../../hooks/useSocket.js';
import Icon from '../ui/Icon.jsx';
import './sharedInChat.css';

const cuando = (fecha) => {
  const d = new Date(fecha), hoy = new Date(), ayer = new Date();
  ayer.setDate(hoy.getDate() - 1);
  if (d.toDateString() === hoy.toDateString()) return 'hoy';
  if (d.toDateString() === ayer.toDateString()) return 'ayer';
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
};

export default function SharedInChat({ idConversacion, miId, otro, siempre = false }) {
  const socket = useSocket();
  const [items, setItems] = useState(null);
  useEffect(() => {
    let vivo = true;
    const cargar = () => api.get(`/files/shared/conversacion/${idConversacion}`).then((r) => { if (vivo) setItems(r.items ?? []); }).catch(() => { if (vivo) setItems([]); });
    cargar();
    const cambio = (m) => { if ((m?.mensaje ?? m)?.idConversacion === idConversacion) cargar(); };
    socket?.on('message:new', cambio);
    socket?.on('message:deleted', cambio);
    return () => { vivo = false; socket?.off('message:new', cambio); socket?.off('message:deleted', cambio); };
  }, [idConversacion, socket]);
  if (!items?.length) return siempre && items ? (
    <section className="public-profile-section sic" aria-labelledby="sic-titulo">
      <h3 id="sic-titulo" className="sic-title">Compartido</h3>
      <p className="sic-empty">Todavía no compartieron archivos</p>
    </section>
  ) : null;
  const medios = items.filter((m) => /^(image|video)\//.test(m.adjunto.tipo)).slice(0, 6);
  const archivos = items.filter((m) => !/^(image|video)\//.test(m.adjunto.tipo)).slice(0, 5);
  const autor = (m) => (m.idAutor === miId ? 'Vos' : otro?.nombreVisible?.split(' ')[0] ?? '');
  return (
    <section className="public-profile-section sic" aria-labelledby="sic-titulo">
      <h3 id="sic-titulo" className="sic-title">Compartido</h3>
      {medios.length > 0 && (
        <div className="sic-grid">
          {medios.map((m) => (
            <a key={m.id} className="sic-thumb" href={`${API_URL}/files/${m.adjunto.id}`} target="_blank" rel="noreferrer" aria-label={`Abrir ${m.adjunto.nombre}`}>
              {m.adjunto.tipo.startsWith('video/')
                ? <><video src={`${API_URL}/files/${m.adjunto.id}`} muted playsInline preload="metadata" /><span className="sic-play" aria-hidden="true"><Icon name="play" size={14} /></span></>
                : <img src={`${API_URL}/files/${m.adjunto.id}`} alt="" loading="lazy" />}
            </a>
          ))}
        </div>
      )}
      {archivos.map((m) => {
        const ext = (m.adjunto.nombre.split('.').pop() ?? '').toUpperCase().slice(0, 4);
        return (
          <a key={m.id} className="sic-file" href={`${API_URL}/files/${m.adjunto.id}`} target="_blank" rel="noreferrer">
            <span className="sic-file-ic">{m.adjunto.tipo.startsWith('audio/') ? <Icon name="microfono" size={18} /> : ext || 'DOC'}</span>
            <span className="sic-file-text"><b>{m.adjunto.nombre}</b><span>{[autor(m), cuando(m.fechaCreacion)].filter(Boolean).join(' · ')}</span></span>
          </a>
        );
      })}
    </section>
  );
}
