import { Suspense } from 'react';
import { Outlet, useOutletContext, useParams } from 'react-router';
import { useCommunity } from '../../hooks/useCommunity.js';
import { CommunityState, useLostCommunity } from '../../pages/CommunityPage.jsx';
import { SkeletonRows } from '../ui/Skeleton.jsx';
import { CommunityHeader } from './CommunityNav.jsx';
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
  useLostCommunity(detail.lost);
  if (!detail.comunidad) return <div className="page"><div className="page-body"><CommunityState {...detail} /></div></div>;
  const contenido = (
    <Suspense fallback={<SkeletonRows rows={4} avatar={36} label="Cargando sección…" />}>
      <Outlet context={detail} />
    </Suspense>
  );
  return (
    <div className="page">
      {!enCanal && <CommunityHeader comunidad={detail.comunidad} />}
      <div className={`page-body cn-body ${enCanal ? 'cn-body-canal' : ''}`}>
        <div className={`cn-config ${enCanal ? 'is-plain' : ''}`}>
          {!enCanal && <CommunitySettingsNav comunidad={detail.comunidad} />}
          <div className="cn-config-main">{contenido}</div>
        </div>
      </div>
    </div>
  );
}
