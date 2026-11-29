import { Suspense } from 'react';
import { Outlet, useOutletContext, useParams } from 'react-router';
import { useCommunity } from '../../hooks/useCommunity.js';
import { CommunityState, useLostCommunity } from '../../pages/CommunityPage.jsx';
import { SkeletonRows } from '../ui/Skeleton.jsx';
import { CommunityHeader } from './CommunityNav.jsx';
import '../../styles/page.css';
import './communityNav.css';

export function useCommunityDetail() {
  return useOutletContext();
}

export default function CommunityLayout() {
  const { id: param, canalId } = useParams();
  const id = /^\d+$/.test(param ?? '') ? Number(param) : NaN;
  const detail = useCommunity(id);
  const collapsible = /^\d+$/.test(canalId ?? '');
  useLostCommunity(detail.lost);
  if (!detail.comunidad) return <div className="page"><div className="page-body"><CommunityState {...detail} /></div></div>;
  return (
    <div className="page">
      <CommunityHeader key={String(collapsible)} comunidad={detail.comunidad} collapsible={collapsible} />
      <div className="page-body cn-body">
        <Suspense fallback={<SkeletonRows rows={4} avatar={36} label="Cargando sección…" />}>
          <Outlet context={detail} />
        </Suspense>
      </div>
    </div>
  );
}
