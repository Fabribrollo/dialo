import {PollCard} from './ChatExtras.jsx';
import MessageBubble from './MessageBubble.jsx';
import AttachmentCard from './AttachmentCard.jsx';
import CallRecord from './CallRecord.jsx';

import { memo, useMemo, useState } from 'react';
import Button from '../ui/Button.jsx';
import Notice from '../ui/Notice.jsx';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';
import InviteEmbed, { INVITE_LINK, linkify } from './InviteEmbed.jsx';
import './chatMessage.css';

function hora(fecha) {
  return new Date(fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function ChatMessage({ mensaje, own, first, connected, onEdit, onDelete, autor }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(e) {
    e?.preventDefault();
    if (!text.trim() || busy || mensaje.adjunto) return;
    setBusy(true);
    setError('');
    try {
      await onEdit(mensaje.id, text);
      setEditing(false);
    } catch (err) {
      setError(err.code === 'MESSAGE_BLOCKED' ? err.message : 'No se pudo guardar el cambio');
    } finally {
      setBusy(false);
    }
  }

  const forma = `${own ? 'msg-own' : 'msg-other'} ${first ? 'msg-first' : ''}`;
  const conAutor = autor && !own;
  const codigos = useMemo(() => (mensaje.contenido ? [...new Set([...mensaje.contenido.matchAll(INVITE_LINK)].map((m) => m[1]))] : []), [mensaje.contenido]);
  const visible = useMemo(() => (mensaje.contenido ? mensaje.contenido.replace(INVITE_LINK, '').replace(/[ \t]+$/gm, '').trim() : ''), [mensaje.contenido]);
  const contenido = useMemo(() => (visible ? linkify(visible) : null), [visible]);
  const conTexto = !mensaje.eliminado && !editing && (!mensaje.adjunto || mensaje.contenido !== 'Archivo adjunto') && (!codigos.length || Boolean(visible));

  if (mensaje.registroLlamada && !mensaje.eliminado) {
    const perdida = /perdida|rechazada|cancelada|ocupada|no iniciada/i.test(mensaje.contenido ?? '');
    return <li data-message-id={mensaje.id} tabIndex={-1} className="msg-call-log"><CallRecord video={/de video/i.test(mensaje.contenido ?? '')} tono={perdida ? 'perdida' : 'neutro'}>{mensaje.contenido} · {hora(mensaje.fechaCreacion)}</CallRecord></li>;
  }

  return (
    <li data-message-id={mensaje.id} tabIndex={-1} className={`msg ${first ? "msg-group-start" : "msg-continuation"} ${own ? 'msg-right' : ''} ${conAutor ? 'msg-author' : ''}`}>
      {conAutor && (first ? <Avatar idUsuario={autor.id} nombre={autor.nombreVisible} foto={autor.fotoUrl} color={autor.colorAvatar} size={38} className="msg-av" /> : <span className="msg-av-gap" />)}
      <div className="msg-col">
      <MessageBubble message={mensaje} own={own} first={first} author={autor}
        connected={connected} onDelete={onDelete}
        onEdit={onEdit ? () => { setText(mensaje.contenido); setEditing(true); } : undefined}
        hideOptions={editing}>
      {mensaje.eliminado ? (
        <span className={`msg-deleted ${forma}`}>{mensaje.eliminadoPorModerador ? 'Mensaje eliminado por moderación' : 'Este mensaje se eliminó'}</span>
      ) : editing && !mensaje.adjunto ? (
        <form className="msg-edit" onSubmit={save}>
          <label className="inp msg-edit-inp">
            <textarea
              aria-label="Editar mensaje"
              autoFocus
              rows={1}
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setEditing(false);
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); save(); }
              }}
            />
          </label>
          {error && (error.startsWith('Bloqueado:')
            ? <div className="msg-blocked-edit" role="alert"><span className="lm-shield"><Icon name="moderacion" size={17} stroke={2.1} /></span><span><b>{error}</b><small>No se guardó el cambio</small></span></div>
            : <Notice tone="error" title={error}>Tu mensaje sigue como estaba.</Notice>)}
          <div className="msg-edit-actions">
            <Button variant="secundario" size="sm" disabled={busy} onClick={() => setEditing(false)}>Cancelar</Button>
            <Button type="submit" size="sm" loading={busy} disabled={!connected || !text.trim()}>Guardar</Button>
          </div>
        </form>
      ) : (
        <>
          {mensaje.adjunto&&<AttachmentCard file={mensaje.adjunto}/>}
          {conTexto&&<span className="bubble-text">{contenido}</span>}
          {mensaje.encuesta&&<PollCard message={mensaje}/>}
          {codigos.map(c=><InviteEmbed key={c} codigo={c}/>)}
        </>
      )}
      </MessageBubble>
      </div>
    </li>
  );
}

// Cada mensaje solo se vuelve a dibujar si cambió él, su autor o la conexión; escribir en el campo no lo toca.
export default memo(ChatMessage);
