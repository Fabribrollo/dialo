import { Link } from 'react-router';
import { useChannelMessages } from '../../hooks/useChannelMessages.js';
import { chooseCommunityChannel } from '../../utils/communityEntry.js';
import { formatListTime } from '../../utils/chat.js';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';
import Notice from '../ui/Notice.jsx';
import { SkeletonRows } from '../ui/Skeleton.jsx';

function RecentMessages({ channel, communityId }) {
  const history = useChannelMessages(channel.id, communityId);
  const messages = history.messages.filter((message) =>
    !message.eliminado && (message.contenido?.trim() || message.adjunto)).slice(-3);
  const accessible = history.ready && !history.lost;
  return (
    <section className="community-chat-preview" aria-labelledby="community-chat-preview-title">
      <header className="community-preview-head">
        <span className="community-preview-icon" aria-hidden="true"><Icon name="canalTexto" size={20} /></span>
        <div>
          <h2 id="community-chat-preview-title">{channel.nombre}</h2>
          <p>Vista previa del chat</p>
        </div>
      </header>
      {history.loading && <SkeletonRows rows={3} avatar={34} label="Cargando mensajes recientes…" />}
      {!history.loading && history.error && <Notice tone="error" title="No se pudo cargar la vista previa." actionLabel={history.lost ? undefined : 'Reintentar'} onAction={history.lost ? undefined : history.reload} />}
      {accessible && (messages.length ? (
        <ol className="community-preview-messages">
          {messages.map((message) => {
            const { autor } = message;
            const name = autor?.nombreVisible || autor?.nombreUsuario || 'Integrante';
            return <li key={message.id}>
              <span aria-hidden="true"><Avatar nombre={name} foto={autor?.fotoUrl} color={autor?.colorAvatar} size={34} /></span>
              <div className="community-preview-message">
                <div><strong>{name}</strong><time dateTime={message.fechaCreacion}>{formatListTime(message.fechaCreacion)}</time></div>
                <p>{message.contenido?.trim().slice(0, 240) || 'Archivo adjunto'}</p>
              </div>
            </li>;
          })}
        </ol>
      ) : <p className="community-preview-empty">Todavía no hay mensajes en este canal.</p>)}
      {!history.lost && <Link className="btn ac pr community-preview-open" to={'/comunidades/' + communityId + '/canales/' + channel.id}>
        Abrir chat <Icon name="mensajes" size={18} />
      </Link>}
    </section>
  );
}

export default function CommunityChatPreview({ channels, communityId, userId }) {
  if (channels.loading) return <SkeletonRows rows={3} avatar={34} label="Cargando canales…" />;
  if (channels.error) return <Notice tone="error" title="No se pudieron cargar los canales." actionLabel="Reintentar" onAction={channels.reload} />;
  const channel = chooseCommunityChannel(channels.items.filter((item) => item.tipo === 'TEXTO'), userId, communityId);
  if (!channel) return <section className="community-chat-preview community-preview-empty">
    <h2>Sin canales de texto disponibles</h2>
    <p>Podés ver los canales de la comunidad desde el menú Canales.</p>
  </section>;
  return <RecentMessages key={channel.id} channel={channel} communityId={communityId} />;
}
