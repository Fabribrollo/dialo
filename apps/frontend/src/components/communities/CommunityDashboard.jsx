import { SkeletonRows } from '../ui/Skeleton.jsx';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useSocket } from '../../hooks/useSocket.js';
import { EVENTS } from '../../constants/events.js';
import { useChannels } from '../../hooks/useChannels.js';
import { useCommunityCollection } from '../../hooks/useCommunityCollection.js';
import { useCommunityModeration } from '../../hooks/useCommunityModeration.js';
import { getCommunityMembers } from '../../services/communitiesService.js';
import { getInvitations } from '../../services/invitationsService.js';
import { api } from '../../services/api.js';
import { hasCommunityPermission } from '../../utils/permissionCatalog.js';
import { invitationStatus } from '../../utils/invitations.js';
import { COMMUNITY_ROLES } from '../../pages/CommunitiesPage.jsx';
import { BentoCard, BentoGrid } from '../ui/Bento.jsx';
import Avatar from '../ui/Avatar.jsx';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import Notice from '../ui/Notice.jsx';
import './communityDashboard.css';
import { presenciaDe } from '../../utils/presence.js';
import CommunityMeetings from './CommunityMeetings.jsx';

const PREVIEW = 6;

function useRecentActivity(id, enabled) {
  const [state, setState] = useState({ id: null, items: [], error: null });
  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    api.get(`/features/communities/${id}/audit`).then(({ items }) => { if (alive) setState({ id, items: items.slice(0, 4), error: null }); })
      .catch((error) => { if (alive) setState({ id, items: [], error }); });
    return () => { alive = false; };
  }, [id, enabled]);
  return { items: state.id === id ? state.items : [], loading: enabled && state.id !== id, error: state.id === id ? state.error : null };
}

function CardHead({ title, to, label }) {
  return <div className="cd-head"><h2>{title}</h2>{to && <Link className="lnk lnk-primario cd-link" to={to}>{label}</Link>}</div>;
}

export default function CommunityDashboard({ comunidad, onLeave }) {
  const base = `/comunidades/${comunidad.id}`;
  const admin = ['ADMIN', 'PROPIETARIO'].includes(comunidad.miRol);
  const canModerate = hasCommunityPermission(comunidad, 'GESTIONAR_MODERACION');
  const canInvite = hasCommunityPermission(comunidad, 'GESTIONAR_INVITACIONES');
  const channels = useChannels(comunidad.id, true);
  const members = useCommunityCollection(comunidad.id, getCommunityMembers);
  const invitations = useCommunityCollection(comunidad.id, getInvitations, canInvite);
  const moderation = useCommunityModeration(comunidad.id, canModerate);
  const activity = useRecentActivity(comunidad.id, admin);
  const socket = useSocket();
  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => members.reload();
    socket.on(EVENTS.USER_UPDATED, refresh);
    return () => socket.off(EVENTS.USER_UPDATED, refresh);
  }, [socket, members.reload]);

  const texto = channels.items.filter((c) => c.tipo === 'TEXTO').length;
  const online = members.items.filter(({ usuario }) => usuario.disponibilidad === 'EN_LINEA');
  const resto = members.items.length - 4;
  const activas = canInvite ? invitations.items.filter((i) => invitationStatus(i) === 'ACTIVA').length : 0;

  return (
    <div className="cd-wrap"><BentoGrid columns={2} className="cd-grid">
      <BentoCard span={2} className="cd-card cd-ch">
        <CardHead title="Canales" to={`${base}/canales`} label="Ver canales" />
        {channels.loading && <SkeletonRows rows={3} avatar={32} square label="Cargando canales…" />}
        {channels.error && <Notice tone="error" title="No se pudieron cargar los canales." actionLabel="Reintentar canales" onAction={channels.reload} />}
        {!channels.loading && !channels.error && !channels.items.length && <span className="cd-state">No hay canales disponibles para tu cuenta.</span>}
        {!channels.loading && !channels.error && channels.items.length > 0 && <>
          <span className="cd-sub">{texto} {texto === 1 ? 'canal' : 'canales'} de texto · {channels.items.length - texto} de voz</span>
          <ul className="cd-channels">
            {channels.items.slice(0, PREVIEW).map((c) => <li key={c.id}>
              <Link className="cd-channel" to={`${base}/canales/${c.id}`}>
                <span className="cd-ch-ic"><Icon name={c.tipo === 'TEXTO' ? 'canalTexto' : 'canalVoz'} size={17} stroke={2} /></span>
                <span className="cd-ch-name">{c.nombre}</span>
                {c.privado && <Icon name="privado" size={14} stroke={2} />}
              </Link>
            </li>)}
          </ul>
          {channels.items.length > PREVIEW && <Link className="lnk cd-more" to={`${base}/canales`}>y {channels.items.length - PREVIEW} más</Link>}
        </>}
      </BentoCard>

      <CommunityMeetings comunidad={comunidad} canales={channels.items} />

      <BentoCard className="cd-card cd-mem">
        <CardHead title="Integrantes" to={`${base}/integrantes`} label="Ver integrantes" />
        {members.loading && <SkeletonRows rows={2} avatar={32} label="Cargando integrantes…" />}
        {members.error && <Notice tone="error" title="No se pudieron cargar los integrantes." actionLabel="Reintentar integrantes" onAction={members.reload} />}
        {!members.loading && !members.error && members.items.length > 0 && (
          <div className="cd-mem-row">
            <span className="cd-stack">
              {(online.length ? online : members.items).slice(0, 4).map(({ usuario }) => <Avatar key={usuario.id} nombre={usuario.nombreVisible} foto={usuario.fotoUrl} color={usuario.colorAvatar} size={38} presence={presenciaDe(usuario)} />)}
              {resto > 0 && <span className="av av-dk" style={{ '--av': '38px' }}>+{resto}</span>}
            </span>
            <span className="cd-mem-count"><span className="dsp">{members.items.length}</span><span>{members.items.length === 1 ? 'integrante' : 'integrantes'} · {online.length} en línea</span></span>
          </div>
        )}
        {!members.loading && !members.error && !members.items.length && <span className="cd-state">No hay integrantes para mostrar.</span>}
      </BentoCard>

      <BentoCard className="cd-card cd-me">
        <CardHead title="Tu lugar" />
        <span className="cd-badges"><span className="bdg bdg-base">{admin && <Icon name="corona" size={12} stroke={2} />}{COMMUNITY_ROLES[comunidad.miRol] ?? 'Integrante'}</span></span>
        {comunidad.miRol !== 'PROPIETARIO' && onLeave && <div className="cd-actions"><Button size="sm" variant="secundario" onClick={onLeave}>Abandonar comunidad</Button></div>}
      </BentoCard>

      {admin && <BentoCard span={canModerate || canInvite ? 1 : 2} className="cd-card cd-act">
        <CardHead title="Actividad reciente" to={canModerate ? `${base}/moderacion?seccion=registro` : undefined} label="Ver todo" />
        {activity.loading && <SkeletonRows rows={2} avatar={28} label="Cargando actividad…" />}
        {activity.error && <span className="cd-state">No se pudo cargar la actividad.</span>}
        {!activity.loading && !activity.error && !activity.items.length && <span className="cd-state">Todavía no hay actividad.</span>}
        {activity.items.length > 0 && <ol className="cd-activity">{activity.items.map((item) => <li key={item.id}>
          <b>{item.actor ?? `Usuario #${item.idActor}`}</b> <span>{item.accion}</span>
          <time>{new Date(item.fecha).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>
        </li>)}</ol>}
      </BentoCard>}

      {canModerate && <BentoCard className="cd-card cd-mod">
        <CardHead title="Moderación" to={`${base}/moderacion`} label="Configurar" />
        {moderation.moderacion ? <>
          <span className="cd-badges"><span className={`bdg ${moderation.moderacion.activa ? 'bdg-acento' : 'bdg-base'}`}><Icon name="ia" size={12} stroke={2} />{moderation.moderacion.activa ? 'IA activa' : 'IA apagada'}</span></span>
          <span className="cd-state">{moderation.moderacion.reglas.length} {moderation.moderacion.reglas.length === 1 ? 'regla' : 'reglas'}</span>
        </> : !moderation.error && <SkeletonRows rows={1} label="Cargando moderación…" />}
        {moderation.error && <span className="cd-state">No se pudo cargar la moderación.</span>}
      </BentoCard>}

      {canInvite && <BentoCard className="cd-card cd-inv">
        <CardHead title="Invitaciones" to={`${base}/invitaciones`} label="Gestionar" />
        {invitations.loading ? <SkeletonRows rows={1} label="Cargando invitaciones…" /> : <span className="cd-mem-count"><span className="dsp">{activas}</span><span>{activas === 1 ? 'invitación activa' : 'invitaciones activas'}</span></span>}
      </BentoCard>}
    </BentoGrid></div>
  );
}
