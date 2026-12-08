import { Suspense, useState } from 'react';
import { Outlet, useLocation, useOutletContext, useParams } from 'react-router';
import { useMobileLayout } from '../../hooks/useMobileLayout.js';
import { useChannels } from '../../hooks/useChannels.js';
import { useAuth } from '../../hooks/useAuth.js';
import CommunityChatPreview from './CommunityChatPreview.jsx';
import { useCommunity } from '../../hooks/useCommunity.js';
import { CommunityState, useLostCommunity } from '../../pages/CommunityPage.jsx';
import RouteMotion from '../ui/RouteMotion.jsx';
import { SkeletonRows } from '../ui/Skeleton.jsx';
import { CommunityHeader, MobileCommunityHeader } from './CommunityNav.jsx';
import CommunitySettingsNav from './CommunitySettingsNav.jsx';
import '../../styles/page.css';
import './communityNav.css';
import { usePageTitle } from '../../hooks/usePageTitle.js';

export function useCommunityDetail() {
  return useOutletContext();
}

export default function CommunityLayout() {
  const { id: param, canalId } = useParams();
  const id = /^\d+$/.test(param ?? '') ? Number(param) : NaN;
  const detail = useCommunity(id);
  usePageTitle(detail.comunidad?.nombre, 1);
  const enCanal = /^\d+$/.test(canalId ?? '');
  const mobile = useMobileLayout();
  const [searchSlot, setSearchSlot] = useState(null);
  const { pathname } = useLocation();
  const { usuario } = useAuth() ?? {};
  const channels = useChannels(id, mobile && Boolean(detail.comunidad));
  const base = '/comunidades/' + id;
  const cover = pathname.replace(/\/$/, '') === base;
  const inPanel = mobile && !cover && !enCanal;
  useLostCommunity(detail.lost);
  if (!detail.comunidad) return <div className="page"><div className="page-body"><CommunityState {...detail} /></div></div>;
  const contenido = (
    <Suspense fallback={<SkeletonRows rows={4} avatar={36} label="Cargando sección…" />}>
      <RouteMotion motionKey={pathname} enabled={!inPanel && !cover}>
        <Outlet context={{ ...detail, mobileChannels: channels, inCommunitySheet: inPanel, searchSlot: mobile && enCanal ? searchSlot : null }} />
      </RouteMotion>
    </Suspense>
  );
  return (
    <div className={mobile ? 'page community-mobile-page' : 'page'}>
      {mobile
        ? <MobileCommunityHeader comunidad={detail.comunidad} channels={channels.items} canalId={canalId}
          cover={!enCanal} searchRef={enCanal ? setSearchSlot : undefined} sectionContent={inPanel ? contenido : null} />
        : !enCanal && <CommunityHeader comunidad={detail.comunidad} />}
      <div className={`page-body cn-body ${enCanal ? 'cn-body-canal' : ''}`}>
        <div className={`cn-config ${enCanal ? 'is-plain' : ''}`}>
          {!enCanal && <CommunitySettingsNav comunidad={detail.comunidad} />}
          <div className="cn-config-main">
            {inPanel ? <CommunityChatPreview communityId={id} userId={usuario?.id} channels={channels} /> : contenido}
          </div>
        </div>
      </div>
    </div>
  );
}
