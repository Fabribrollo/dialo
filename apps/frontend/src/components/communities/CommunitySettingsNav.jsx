import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import Icon from '../ui/Icon.jsx';
import { communitySections } from './CommunityNav.jsx';
import './communitySettingsNav.css';

function NavGroup({ seccion, activa, actual }) {
  const [abierto, setAbierto] = useState(activa);
  useEffect(() => { if (activa) setAbierto(true); }, [activa]);
  const id = `csn-${seccion.icon}`;
  return (
    <div className={`csn-group ${abierto ? 'is-open' : ''}`}>
      <button type="button" className={`csn-item csn-head ${activa ? 'is-parent' : ''}`} aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto((v) => !v)}>
        <Icon name={seccion.icon} size={16} stroke={2} />{seccion.label}
        <span className="csn-chev"><Icon name="chevron" size={14} stroke={2.4} /></span>
      </button>
      <div className="csn-subs" id={id}>
        {seccion.hijos.map((h) => {
          const on = activa && actual === h.value;
          return <Link key={h.value} to={`${seccion.to}?seccion=${h.value}`} className={`csn-item csn-sub ${on ? 'is-on' : ''}`} aria-current={on ? 'page' : undefined}>{h.label}</Link>;
        })}
      </div>
    </div>
  );
}

export default function CommunitySettingsNav({ comunidad }) {
  const { pathname, search } = useLocation();
  const actual = new URLSearchParams(search).get('seccion');
  const activa = (s) => (s.exact ? pathname.replace(/\/$/, '') === s.to : pathname.startsWith(s.to));
  return (
    <nav className="csn" aria-label="Configuración de la comunidad">
      {communitySections(comunidad).map((s) => [
        s.separado && <span key={`${s.to}-sep`} className="csn-sep" />,
        s.hijos?.length ? <NavGroup key={s.to} seccion={s} activa={activa(s)} actual={actual} /> : (
          <Link key={s.to} to={s.to} className={`csn-item ${activa(s) ? 'is-on' : ''}`} aria-current={activa(s) ? 'page' : undefined}>
            <Icon name={s.icon} size={16} stroke={2} />{s.label}
          </Link>
        ),
      ])}
    </nav>
  );
}
