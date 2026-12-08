import { openProfile } from '../../utils/profiles.js';
import Icon from '../ui/Icon.jsx';
import { MessageOptions, MessageReactions, ReplyQuote } from './MessageInteractions.jsx';
import './messageBubble.css';

const timeFormat = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false });

export default function MessageBubble({
  message, own, first, author, albumSize, connected, onEdit, onDelete, hideOptions, children,
}) {
  const date = new Date(message.fechaCreacion);
  const classes = [
    'message-bubble bubble-thread',
    own ? 'bubble-own' : 'bubble-other',
    first ? 'bubble-start' : 'bubble-following',
    albumSize ? 'bubble-album' : message.adjunto ? 'bubble-media' : 'bubble-copy',
    message.adjunto?.tipo?.startsWith('audio/') && 'bubble-voice',
    message.eliminado && 'bubble-removed',
  ].filter(Boolean).join(' ');

  return (
    <article className={classes}>
      <div className="bubble-content">
        {first && author && !own && (
          <button type="button" className="bubble-author profile-name" onClick={() => openProfile(author.id)}>
            {author.nombreVisible}
          </button>
        )}
        {!message.eliminado && <ReplyQuote message={message} />}
        {children}
      </div>
      <footer className="bubble-footer">
        {!albumSize && <MessageReactions message={message} />}
        <div className="bubble-details">
          <span className="bubble-meta">
            {albumSize && <span>{albumSize} adjuntos</span>}
            {!message.eliminado && message.fechaFijado && <span className="bubble-pin"><Icon name="pin" size={12} /> Fijado</span>}
            {!message.eliminado && !message.adjunto && message.fechaEdicion && <span>Editado</span>}
            {!message.eliminado && message.viaAgente && <span>Vía agente</span>}
            <time dateTime={message.fechaCreacion} title={date.toLocaleString('es-AR')}>
              {Number.isFinite(date.getTime()) ? timeFormat.format(date) : ''}
            </time>
          </span>
          {!hideOptions && <MessageOptions message={message} connected={connected} onEdit={onEdit} onDelete={onDelete} />}
        </div>
      </footer>
    </article>
  );
}
