import { hasCommunityPermission } from '../../utils/permissionCatalog.js';
import { useRef, useState } from 'react';
import { useCommunities } from '../../context/CommunitiesContext.jsx';
import { leaveCommunity } from '../../services/communitiesService.js';
import CommunityActionDialog from './CommunityActionDialog.jsx';
import { useMobileLayout } from '../../hooks/useMobileLayout.js';
import CommunitySheet from '../ui/CommunitySheet.jsx';
import CommunityMeetings, { LiveMeetingButton } from './CommunityMeetings.jsx';
import { Link, useLocation, useNavigate } from 'react-router';
import CommunityTile from '../ui/CommunityTile.jsx';
import Icon from '../ui/Icon.jsx';
import Menu from '../ui/Menu.jsx';
import { MobileNotificationsButton } from '../shell/MobileNav.jsx';
import ChannelRail from '../channels/ChannelRail.jsx';
import SharedInChat, { SharedDirectory } from '../shell/SharedInChat.jsx';
import { setSearchOpen } from '../chat/ChatSearch.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useChannels } from '../../hooks/useChannels.js';
import '../../styles/page.css';
import './communityNav.css';

export function moderationSections(comunidad) {
  const modera = hasCommunityPermission(comunidad, 'GESTIONAR_MODERACION');
  const registro = ['ADMIN', 'PROPIETARIO'].includes(comunidad.miRol);
  return [
    ...(modera ? [{ value: 'reglas', label: 'Reglas e IA' }, { value: 'pendientes', label: 'Pendientes' }, { value: 'bloqueados', label: 'Bloqueados' }] : []),
    ...(registro ? [{ value: 'registro', label: 'Registro' }] : []),
  ];
}

export function communitySections(comunidad) {
  const base = `/comunidades/${comunidad.id}`;
  const canales = ['PROPIETARIO', 'ADMIN'].includes(comunidad.miRol) || hasCommunityPermission(comunidad, 'GESTIONAR_CANALES');
  return [
    { to: base, label: 'Resumen', icon: 'grilla', exact: true },
    ...(canales ? [{ to: `${base}/canales`, label: 'Gestionar canales', title: 'Canales', icon: 'canalTexto', exact: true }] : []),
    { to: `${base}/integrantes`, label: 'Integrantes', icon: 'amigos' },
    ...(hasCommunityPermission(comunidad, 'GESTIONAR_ROLES') ? [{ to: `${base}/roles`, label: 'Roles', icon: 'corona' }] : []),
    { to: `${base}/reuniones`, label: 'Reuniones', icon: 'calendario' },
    ...(hasCommunityPermission(comunidad, 'GESTIONAR_INVITACIONES') ? [{ to: `${base}/invitaciones`, label: 'Invitaciones', icon: 'enlace' }] : []),
    ...(hasCommunityPermission(comunidad, 'GESTIONAR_MODERACION') ? [{ to: `${base}/moderacion`, label: 'Moderación', icon: 'moderacion', hijos: moderationSections(comunidad) }] : []),
    ...(hasCommunityPermission(comunidad, 'EDITAR_COMUNIDAD') ? [{ to: `${base}/editar`, label: 'Editar comunidad', icon: 'lapiz', separado: true }] : []),
  ];
}

export function CommunityMenu({ comunidad, channels = [] }) {
  const mobile = useMobileLayout();
  return mobile
    ? <MobileCommunityMenu key={comunidad.id} comunidad={comunidad} channels={channels} />
    : <DesktopCommunityMenu comunidad={comunidad} />;
}

function MobileCommunityMenu({ comunidad, channels, subtitle, section, canal }) {
  const [menu, setMenu] = useState(null);
  const { usuario } = useAuth() ?? {};
  const [todo, setTodo] = useState(false);
  const buscable = canal?.tipo === 'TEXTO' && canal.misPermisos?.includes('VER');
  const [leaving, setLeaving] = useState(false);
  const trigger = useRef(null);
  const leaveTrigger = useRef(null);
  const navigation = useLocation();
  const navigate = useNavigate();
  const { forget } = useCommunities();
  const sections = communitySections(comunidad);
  const base = '/comunidades/' + comunidad.id;
  const information = sections.filter(({ to }) => to === base + '/integrantes');
  // Reuniones tiene su propio boton en la hoja.
  const administration = sections.filter((item) => item.to !== base && item.to !== base + '/reuniones' && !information.includes(item));
  const requestedOrigin = navigation.state?.communityOrigin;
  const validOrigin = requestedOrigin === base || (typeof requestedOrigin === 'string'
    && requestedOrigin.startsWith(base + '/canales/') && /^\d+$/.test(requestedOrigin.split('/').at(-1)));
  const origin = validOrigin ? requestedOrigin : base;
  const currentOrigin = navigation.pathname.startsWith(base + '/canales/') && /^\d+$/.test(navigation.pathname.split('/').at(-1))
    ? navigation.pathname : base;
  const panel = section ? 'section' : menu?.key === navigation.key ? menu.page : null;
  const openMenu = (page) => setMenu({ page, key: navigation.key });
  const returnState = (page) => ({ communityOrigin: section ? origin : currentOrigin, communityGroup: page });
  const returnedMenu = !section && navigation.state?.communityMenu === 'info'
    ? 'info'
    : !section && navigation.state?.communityMenu === 'admin' && administration.length ? 'admin' : null;
  const active = panel ?? (menu?.key === navigation.key ? null : returnedMenu);
  const title = section?.title ?? (active === 'admin' ? 'Administrar' : active === 'meetings' ? 'Reuniones' : active === 'shared' ? 'Archivos compartidos' : 'Información');

  const close = () => {
    openMenu(null); setTodo(false);
    if (section) navigate(origin, { replace: true });
  };
  const back = () => {
    if (!section) { openMenu('info'); return; }
    const group = navigation.state?.communityGroup ?? (information.some(({ to }) => to === navigation.pathname) ? 'info' : 'admin');
    navigate(origin, { replace: true, state: { communityMenu: group } });
  };
  const links = (items, group) => items.map((item) => (
    <Link key={item.to} to={item.to} state={returnState(group)} className="community-sheet-row">
      <Icon name={item.icon} size={18} /><span>{item.label}</span>
    </Link>
  ));

  return (
    <div className="cn-menu-wrap">
      <button ref={trigger} type="button" className="cn-switch cn-mobile-switch" aria-haspopup="dialog"
        aria-expanded={Boolean(active)} onClick={() => openMenu('info')}>
        <CommunityTile nombre={comunidad.nombre} imagen={comunidad.imagenUrl} size={28} />
        <span className="community-mobile-labels">
          {subtitle && <span className="cn-switch-name">{comunidad.nombre}</span>}
          <strong>{subtitle ?? comunidad.nombre}</strong>
        </span>
        <Icon name="chevron" size={14} />
      </button>
      <CommunitySheet label={title} open={Boolean(active)} onClose={close} returnFocusRef={trigger} detail={Boolean(section)}
        onBack={active && active !== 'info' ? back : undefined}>
        {active === 'section' && section.content}
        {active === 'info' && <>
          {/* Buscar y compartido del canal abierto viven aca para no llenar la barra del celular. */}
          {buscable && <button type="button" className="community-sheet-row" onClick={() => { close(); setSearchOpen(true); }}>
            <Icon name="buscar" size={18} /><span>Buscar mensajes</span>
          </button>}
          {canal && usuario && <button type="button" className="community-sheet-row" onClick={() => openMenu('shared')}>
            <Icon name="grilla" size={18} /><span>Archivos compartidos</span>
          </button>}
          {links(information, 'info')}
          <button type="button" className="community-sheet-row" onClick={() => openMenu('meetings')}>
            <Icon name="calendario" size={18} /><span>Reuniones</span>
          </button>
          {administration.length > 0 && <button type="button" className="community-sheet-row community-sheet-admin" onClick={() => openMenu('admin')}>
            <Icon name="ajustes" size={18} /><span>Administrar</span>
          </button>}
          {comunidad.miRol !== 'PROPIETARIO' && <button ref={leaveTrigger} type="button" className="community-sheet-row community-sheet-leave" onClick={() => setLeaving(true)}>
            <Icon name="cerrarSesion" size={18} /><span>Abandonar comunidad</span>
          </button>}
        </>}
        {active === 'admin' && administration.map((item) => item.hijos?.length
          ? <details key={item.to} className="community-sheet-group">
              <summary className="community-sheet-row"><Icon name={item.icon} size={18} /><span>{item.label}</span><Icon name="chevron" size={16} /></summary>
              <div className="community-sheet-children">
                {item.hijos.map((child) => (
                  <Link key={child.value} to={item.to + '?seccion=' + child.value} state={returnState('admin')}
                    className="community-sheet-row community-sheet-subrow">{child.label}</Link>
                ))}
              </div>
            </details>
          : links([item], 'admin'))}
        {active === 'meetings' && <CommunityMeetings comunidad={comunidad} canales={channels} enDialogo />}
        {active === 'shared' && canal && usuario && <div className="public-profile profile-card-v2 sic-solo community-sheet-shared">
          {todo
            ? <SharedDirectory idCanal={canal.id} alIr={close} miId={usuario.id} onVolver={() => setTodo(false)} volverLabel="Volver" />
            : <SharedInChat idCanal={canal.id} alIr={close} miId={usuario.id} siempre onVerTodo={() => setTodo(true)} />}
        </div>}
        {active === 'info' && leaving && <CommunityActionDialog title={'¿Abandonar «' + comunidad.nombre + '»?'}
          description="Perderás el acceso a la comunidad y sus canales. Para volver a una comunidad privada vas a necesitar una invitación válida."
          confirmLabel="Abandonar comunidad" returnFocusRef={leaveTrigger} onClose={() => setLeaving(false)}
          onConfirm={async () => {
            await leaveCommunity(comunidad.id);
            forget(comunidad.id);
            navigate('/comunidades', { replace: true, state: { notice: 'Abandonaste la comunidad.' } });
          }} />}
      </CommunitySheet>
    </div>
  );
}

function DesktopCommunityMenu({ comunidad }) {
  const [abierto, setAbierto] = useState(false);
  const { pathname } = useLocation();
  const secciones = communitySections(comunidad);
  return (
    <span className="cn-menu-wrap">
      <button type="button" className={`pr cn-switch ${abierto ? 'is-open' : ''}`} aria-haspopup="menu" aria-expanded={abierto} onPointerDown={(e) => e.stopPropagation()} onClick={() => setAbierto((v) => !v)}>
        <CommunityTile nombre={comunidad.nombre} imagen={comunidad.imagenUrl} size={24} />
        <span className="cn-switch-name">{comunidad.nombre}</span>
        <span className={`cn-chev ${abierto ? 'is-open' : ''}`}><Icon name="chevron" size={14} stroke={2.4} /></span>
      </button>
      <Menu open={abierto} onClose={() => setAbierto(false)} label={comunidad.nombre} className="cn-menu">
        {secciones.map((s) => {
          const actual = s.exact ? pathname === s.to : pathname.startsWith(s.to);
          return [
            s.separado && <span key={`${s.to}-sep`} className="cn-menu-sep" />,
            <Link key={s.to} to={s.to} role="menuitem" className={`mi cn-mi ${actual ? 'is-on' : ''}`} aria-current={actual ? 'page' : undefined} onClick={() => setAbierto(false)}>
              <Icon name={s.icon} size={16} stroke={2} />{s.label}
            </Link>,
          ];
        })}
      </Menu>
    </span>
  );
}

export function CommunityHeader({ comunidad }) {
  const { pathname } = useLocation();
  const canales = useChannels(comunidad.id, true);
  const seccion = [...communitySections(comunidad)].reverse().find((s) => (s.exact ? pathname === s.to : pathname.startsWith(s.to)));
  const titulo = seccion?.title ?? seccion?.label ?? 'Resumen';
  return (
    <header className="cn-head">
      <div className="cn-title">
        <CommunityMenu comunidad={comunidad} channels={canales.items} />
        <h1 className="dsp">{titulo}</h1>
      </div>
      <ChannelRail items={canales.items} base={`/comunidades/${comunidad.id}/canales`} selectedId={null}><LiveMeetingButton comunidad={comunidad} /></ChannelRail>
    </header>
  );
}

export function MobileCommunityHeader({ comunidad, channels, canalId, cover, sectionContent, searchRef }) {
  const { pathname, search } = useLocation();
  const base = '/comunidades/' + comunidad.id;
  const selectedId = /^\d+$/.test(canalId ?? '') ? Number(canalId) : null;
  const channel = channels.find((item) => item.id === selectedId);
  const section = communitySections(comunidad).find((item) =>
    item.exact ? pathname.replace(/\/$/, '') === item.to : pathname.startsWith(item.to));
  const subsection = section?.hijos?.find((item) => item.value === new URLSearchParams(search).get('seccion'));
  const sectionTitle = subsection?.label ?? (canalId === 'nuevo' ? 'Crear canal' : section?.label ?? 'Gestionar canales');
  const title = channel?.nombre ?? (selectedId ? 'Canal' : 'Inicio');
  return (
    <header className="community-mobile-header">
      <div className="community-mobile-bar">
        <Link to={cover ? '/comunidades' : base} className="ib lg pr community-mobile-back"
          aria-label={cover ? 'Volver a comunidades' : 'Volver al inicio de la comunidad'}>
          <Icon name="atras" size={18} />
        </Link>
        <div className="community-mobile-identity">
          <MobileCommunityMenu key={comunidad.id} comunidad={comunidad} channels={channels} subtitle={selectedId ? title : null} canal={channel}
            section={sectionContent ? { title: sectionTitle, content: sectionContent } : null} />
          <h1 className="sr-only">{selectedId ? title : comunidad.nombre}</h1>
        </div>
        {searchRef && <div ref={searchRef} className="community-mobile-search" />}
        {cover && <MobileNotificationsButton />}
      </div>
      <div className="community-mobile-channels">
        <ChannelRail items={channels} base={base + '/canales'} selectedId={selectedId} siempreLista />
      </div>
    </header>
  );
}

export default CommunityHeader;
