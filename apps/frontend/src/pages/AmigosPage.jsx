import { useLocation } from 'react-router';
import { useMobileLayout } from '../hooks/useMobileLayout.js';
import { MobileNotificationsButton } from '../components/shell/MobileNav.jsx';
import Icon from '../components/ui/Icon.jsx';
import { SkeletonRows } from '../components/ui/Skeleton.jsx';
import { useState } from 'react';
import { AmigosLista } from '../components/friends/AmigosLista.jsx';
import { BuscadorUsuarios } from '../components/friends/BuscadorUsuarios.jsx';
import { SolicitudesEnviadas, SolicitudesRecibidas } from '../components/friends/SolicitudesListas.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import Notice from '../components/ui/Notice.jsx';
import { useFriends } from '../hooks/useFriends.js';
import '../styles/friends.css';
import { usePageTitle } from '../hooks/usePageTitle.js';

export default function AmigosPage() {
  usePageTitle('Amigos');
  const friends = useFriends();
  const { state } = useLocation();
  const [tab, setTab] = useState(() => state?.buscarPersonas ? 'buscar' : 'amigos');
  const mobile = useMobileLayout();
  const pendientes = friends.recibidas.length;
  const tabs = [
    { value: 'amigos', label: 'Mis amigos' },
    { value: 'solicitudes', label: <>Solicitudes{pendientes > 0 && <span className="seg-count">{pendientes}</span>}</> },
    { value: 'buscar', label: 'Buscar personas' },
  ];

  return (
    <div className="page friends-page">
      <header className="page-head mobile-section-header">
        <h1 className="dsp">Amigos</h1>
        {mobile && <MobileNotificationsButton />}
      </header>
      <div className="page-tabs mobile-section-tabs">
        <Segmented dark className="fr-tabs" options={tabs} value={tab} onChange={setTab} label="Secciones de amigos" />
      </div>
      <div className="page-body">
        {friends.estado === 'cargando' && <SkeletonRows rows={4} avatar={44} action label="Cargando amigos…" />}
        {friends.estado === 'error' && <Notice tone="error" title={friends.error} actionLabel="Reintentar" onAction={friends.recargar} />}
        {friends.estado === 'listo' && tab === 'amigos' && <AmigosLista friends={friends} />}
        {friends.estado === 'listo' && tab === 'solicitudes' && (
          <>
            <h2 className="page-h2">Recibidas</h2>
            <SolicitudesRecibidas friends={friends} />
            {mobile ? <details className="mobile-disclosure friends-sent">
              <summary><span>Enviadas ({friends.enviadas.length})</span><Icon name="chevron" size={16} /></summary>
              <SolicitudesEnviadas friends={friends} />
            </details> : <>
              <h2 className="page-h2 page-h2-gap">Enviadas</h2>
              <SolicitudesEnviadas friends={friends} />
            </>}
          </>
        )}
        {tab === 'buscar' && <BuscadorUsuarios friends={friends} />}
      </div>
    </div>
  );
}
