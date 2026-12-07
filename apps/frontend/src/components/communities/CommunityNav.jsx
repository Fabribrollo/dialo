import { hasCommunityPermission } from '../../utils/permissionCatalog.js';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import CommunityTile from '../ui/CommunityTile.jsx';
import Icon from '../ui/Icon.jsx';
import Menu from '../ui/Menu.jsx';
import ChannelRail from '../channels/ChannelRail.jsx';
import { useChannels } from '../../hooks/useChannels.js';
import '../../styles/page.css';
import './communityNav.css';

export function moderationSections(comunidad) {
  const modera = hasCommunityPermission(comunidad, 'GESTIONAR_MODERACION');
  const registro = ['ADMIN', 'PROPIETARIO'].includes(comunidad.miRol);
  return [
    ...(modera ? [{ value: 'reglas', label: 'Reglas e IA' }, { value: 'pendientes', label: 'Pendientes' }, { value: 'bloqueados', label: 'Bloqueados' }, { value: 'reuniones', label: 'Reuniones' }] : []),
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
    { to: `${base}/roles`, label: 'Roles', icon: 'corona' },
    ...(hasCommunityPermission(comunidad, 'GESTIONAR_INVITACIONES') ? [{ to: `${base}/invitaciones`, label: 'Invitaciones', icon: 'enlace' }] : []),
    ...(hasCommunityPermission(comunidad, 'GESTIONAR_MODERACION') ? [{ to: `${base}/moderacion`, label: 'Moderación', icon: 'moderacion', hijos: moderationSections(comunidad) }] : []),
    ...(hasCommunityPermission(comunidad, 'EDITAR_COMUNIDAD') ? [{ to: `${base}/editar`, label: 'Editar comunidad', icon: 'lapiz', separado: true }] : []),
  ];
}

export function CommunityMenu({ comunidad }) {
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
        <CommunityMenu comunidad={comunidad} />
        <h1 className="dsp">{titulo}</h1>
      </div>
      <ChannelRail items={canales.items} base={`/comunidades/${comunidad.id}/canales`} selectedId={null} />
    </header>
  );
}

export default CommunityHeader;
