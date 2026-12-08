import { useState } from 'react';
import { Link } from 'react-router';
import Card from '../ui/Card.jsx';
import Icon from '../ui/Icon.jsx';
import './channelList.css';

export default function ChannelList({ items, base, canManage, disabled, onReorder, onEdit, compact = false }) {
  const [reordering, setReordering] = useState(false);
  const showOrder = canManage && (!compact || reordering);
  const [drag, setDrag] = useState(null);
  const [order, setOrder] = useState(null);
  const shown = order ? order.map((id) => items.find((c) => c.id === id)).filter(Boolean) : items;

  function enter(id) {
    if (drag === null || drag === id) return;
    const ids = shown.map((c) => c.id);
    const from = ids.indexOf(drag), to = ids.indexOf(id);
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    setOrder(ids);
  }
  function end() {
    const ids = order;
    setDrag(null);
    setOrder(null);
    if (ids && ids.join() !== items.map((c) => c.id).join()) onReorder(ids);
  }

  function move(position, offset) {
    const next = position + offset;
    if (disabled || drag !== null || next < 0 || next >= items.length) return;
    const ids = items.map((channel) => channel.id);
    [ids[position], ids[next]] = [ids[next], ids[position]];
    onReorder(ids);
  }

  return (
    <nav aria-label="Lista de canales" className={compact ? 'channel-compact' : undefined}>
      {compact && canManage && items.length > 1 && <button type="button" className="community-secondary-action" aria-pressed={reordering}
        onClick={() => setReordering((value) => !value)}>
        {reordering ? 'Terminar de ordenar' : 'Reordenar'}
      </button>}
      <Card as="ul" className="chl">
      {shown.map((canal, position) => (
        <li
          key={canal.id}
          className={`li chl-row ${canManage ? 'chl-dnd' : ''} ${drag === canal.id ? 'chl-drag' : ''}`}
          draggable={canManage && !compact && !disabled}
          onDragStart={(e) => { e.dataTransfer?.setData('text/plain', String(canal.id)); setDrag(canal.id); }}
          onDragEnter={() => enter(canal.id)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); end(); }}
          onDragEnd={end}
        >
          {canManage && <span className="chl-grip" aria-hidden="true"><Icon name="grip" size={18} stroke={2} /></span>}
          <Link to={`${base}/${canal.id}`} className="chl-link" aria-label={`${canal.tipo === 'TEXTO' ? 'Texto' : 'Voz'} ${canal.nombre}`}>
            <span className="cd-ch-ic">{canal.tipo === 'TEXTO' ? <Icon name="canalTexto" size={16} stroke={2.1} /> : <Icon name="canalVoz" size={17} stroke={2} />}</span>
            <span className="chl-name">{canal.nombre}{canal.bloqueado && <span className="li-sub"> · Bloqueado{canal.solicitud==='PENDIENTE'?' · Solicitud pendiente':''}</span>}</span>
          </Link>
          <span className="cd-ch-priv">{canal.privado ? <><Icon name="privado" size={13} stroke={2} />Privada</> : <><Icon name="publica" size={13} stroke={2} />Pública</>}</span>
          {showOrder && (
            <div className="chl-order" role="group" aria-label={`Orden de ${canal.nombre}`}>
              <button type="button" className="chl-move chl-move-up pr" disabled={disabled || position === 0}
                aria-label={`Subir ${canal.nombre}`} onClick={() => move(position, -1)}>
                <Icon name="chevron" size={15} stroke={2} />
              </button>
              <button type="button" className="chl-move chl-move-down pr" disabled={disabled || position === items.length - 1}
                aria-label={`Bajar ${canal.nombre}`} onClick={() => move(position, 1)}>
                <Icon name="chevron" size={15} stroke={2} />
              </button>
            </div>
          )}
          {canManage && (!compact || !reordering) && (
            <button type="button" className="chl-edit pr" aria-label={`Editar «${canal.nombre}»`} onClick={(e) => onEdit(canal, e.currentTarget)}>
              <Icon name="lapiz" size={15} stroke={2} />
            </button>
          )}
        </li>
      ))}
    </Card></nav>
  );
}
